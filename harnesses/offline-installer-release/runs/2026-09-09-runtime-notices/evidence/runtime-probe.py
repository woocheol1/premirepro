import os,sys,json,pathlib,traceback,socket
root=pathlib.Path.cwd(); ev=root/'harnesses/offline-installer-release/runs/2026-09-09-runtime-notices/evidence'; pack=root/'dist/internal/self-contained-runtime-pack/runtime-root/TFAgent'
os.environ.update(HF_HUB_OFFLINE='1',TRANSFORMERS_OFFLINE='1',HF_HOME=str(pack/'models/whisperx/huggingface'),TORCH_HOME=str(pack/'models/whisperx/torch'),TF_AGENT_WHISPERX_MODEL_ROOT=str(pack/'models/whisperx'),SUPERTONIC_CACHE_DIR=str(pack/'models/supertonic/supertonic3'),PYTHONDONTWRITEBYTECODE='1')
os.environ['PATH']=str(pack/'tools/ffmpeg/8.0.1')+os.pathsep+os.environ.get('SystemRoot','C:/Windows')+'/System32'
import shutil
print('FFmpeg',shutil.which('ffmpeg'),flush=True)
def denied(*a,**k):raise RuntimeError('NETWORK DISABLED FOR OFFLINE PROBE')
socket.socket.connect=denied
print('Python',sys.version,flush=True)
import torch
print('torch',torch.__version__,'cuda',torch.cuda.is_available(),torch.version.cuda,flush=True)
print('GPU',torch.cuda.get_device_name(0),flush=True)
print('CUDA tensor result',(torch.ones(8,device='cuda')*2).sum().item(),flush=True)
if sys.argv[1]=='tts':
 import onnxruntime as ort
 ort.preload_dlls()
 print('advertised',ort.get_available_providers(),flush=True)
 import supertonic.loader as loader
 loader.DEFAULT_ONNX_PROVIDERS=['CUDAExecutionProvider']
 from supertonic import TTS
 tts=TTS(model='supertonic-3',auto_download=False)
 sessions=[tts.model.dp_ort,tts.model.text_enc_ort,tts.model.vector_est_ort,tts.model.vocoder_ort]
 providers=[s.get_providers() for s in sessions]
 print('bound sessions',providers,flush=True)
 assert all('CUDAExecutionProvider' in p for p in providers)
 wav,dur=tts.synthesize('안녕하세요. 설치 후 음성 생성 기능을 확인하고 있습니다.',voice_style=tts.get_voice_style('F1'),total_steps=5,speed=1.0,lang='ko')
 tts.save_audio(wav, str(ev/'runtime-supertonic-ko.wav'))
 print('TTS PASS',wav.shape,'sample rate',tts.sample_rate,'duration',dur,flush=True)
else:
 import importlib.util
 spec=importlib.util.spec_from_file_location('worker',root/'client/whisperx-worker.py'); worker=importlib.util.module_from_spec(spec); spec.loader.exec_module(worker)
 result=worker.WhisperxWorker().transcribe(dict(id='offline-smoke',audioPath=str(ev/'runtime-supertonic-ko.wav'),outputDir=str(ev/'runtime-whisperx'),language='ko',batchSize=1))
 print('WhisperX PASS',result,flush=True)
