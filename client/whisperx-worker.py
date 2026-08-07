import gc
import json
import os
import sys
import threading
import time
import traceback

import torch
import whisperx
from whisperx.utils import get_writer


PROTOCOL_PREFIX = "TF_AGENT_WHISPERX "


def parent_is_alive(parent_pid):
    if parent_pid <= 0:
        return True
    if os.name == "nt":
        import ctypes

        process_query_limited_information = 0x1000
        handle = ctypes.windll.kernel32.OpenProcess(
            process_query_limited_information, False, parent_pid
        )
        if not handle:
            return False
        ctypes.windll.kernel32.CloseHandle(handle)
        return True
    try:
        os.kill(parent_pid, 0)
        return True
    except OSError:
        return False


def watch_parent():
    try:
        parent_pid = int(os.environ.get("TF_AGENT_PARENT_PID", "0"))
    except ValueError:
        return
    if parent_pid <= 0:
        return
    while True:
        time.sleep(2)
        if not parent_is_alive(parent_pid):
            os._exit(0)


def emit(message):
    sys.stdout.write(PROTOCOL_PREFIX + json.dumps(message, ensure_ascii=False) + "\n")
    sys.stdout.flush()


class WhisperxWorker:
    def __init__(self):
        self.asr_key = None
        self.asr_model = None
        self.align_models = {}

    def progress(self, request_id, stage, percent=0, detail=""):
        emit(
            {
                "type": "progress",
                "id": request_id,
                "stage": stage,
                "percent": percent,
                "detail": detail,
            }
        )

    def ensure_asr_model(self, request_id, model_name, language):
        model_language = None if language in ("", "auto", None) else language
        key = (model_name, model_language)
        if self.asr_model is not None and self.asr_key == key:
            return
        if self.asr_model is not None:
            del self.asr_model
            self.asr_model = None
            gc.collect()
            torch.cuda.empty_cache()
        self.progress(request_id, "model", 0, "WhisperX GPU 모델 준비 중")
        self.asr_model = whisperx.load_model(
            model_name,
            "cuda",
            compute_type="float16",
            language=model_language,
            download_root=os.environ.get("TF_AGENT_WHISPERX_MODEL_ROOT") or None,
        )
        self.asr_key = key

    def ensure_align_model(self, request_id, language):
        if language in self.align_models:
            return self.align_models[language]
        self.progress(request_id, "align-model", 0, "단어 정렬 모델 준비 중")
        self.align_models[language] = whisperx.load_align_model(
            language_code=language,
            device="cpu",
        )
        return self.align_models[language]

    def prepare(self, request):
        request_id = request["id"]
        model_name = request.get("model") or "large-v3-turbo"
        language = request.get("language") or "ko"
        self.ensure_asr_model(request_id, model_name, language)
        if language != "auto":
            self.ensure_align_model(request_id, language)
        self.progress(request_id, "ready", 100, "WhisperX 준비 완료")
        return {"model": model_name, "language": language}

    def transcribe(self, request):
        request_id = request["id"]
        audio_path = request["audioPath"]
        output_dir = request["outputDir"]
        model_name = request.get("model") or "large-v3-turbo"
        requested_language = request.get("language") or "ko"
        batch_size = int(request.get("batchSize") or 8)

        self.ensure_asr_model(request_id, model_name, requested_language)
        self.progress(request_id, "audio", 0, "선택 구간 오디오 읽는 중")
        audio = whisperx.load_audio(audio_path)

        self.progress(request_id, "transcribe", 0, "WhisperX 전사 중")
        result = self.asr_model.transcribe(
            audio,
            batch_size=batch_size,
            progress_callback=lambda value: self.progress(
                request_id, "transcribe", value, "WhisperX 전사 중"
            ),
        )

        detected_language = result.get("language") or (
            "ko" if requested_language == "auto" else requested_language
        )
        align_model, align_metadata = self.ensure_align_model(
            request_id, detected_language
        )
        self.progress(request_id, "align", 0, "단어 타이밍 정렬 중")
        result = whisperx.align(
            result["segments"],
            align_model,
            align_metadata,
            audio,
            "cpu",
            return_char_alignments=False,
            progress_callback=lambda value: self.progress(
                request_id, "align", value, "단어 타이밍 정렬 중"
            ),
        )
        result["language"] = detected_language

        self.progress(request_id, "write", 0, "자막 파일 저장 중")
        os.makedirs(output_dir, exist_ok=True)
        writer = get_writer("all", output_dir)
        writer(
            result,
            audio_path,
            {
                "highlight_words": False,
                "max_line_count": None,
                "max_line_width": None,
            },
        )
        self.progress(request_id, "complete", 100, "WhisperX 처리 완료")
        return {
            "language": detected_language,
            "segments": len(result.get("segments") or []),
        }

    def handle(self, request):
        action = request.get("action")
        if action == "prepare":
            return self.prepare(request)
        if action == "transcribe":
            return self.transcribe(request)
        raise ValueError("Unsupported worker action: " + str(action))


def main():
    threading.Thread(target=watch_parent, daemon=True).start()
    worker = WhisperxWorker()
    while True:
        line = sys.stdin.readline()
        if not line:
            break
        request = None
        try:
            request = json.loads(line)
            result = worker.handle(request)
            emit({"type": "result", "id": request.get("id"), "result": result})
        except Exception as error:
            traceback.print_exc(file=sys.stderr)
            emit(
                {
                    "type": "error",
                    "id": request.get("id") if request else None,
                    "error": str(error),
                }
            )


if __name__ == "__main__":
    main()
