from __future__ import annotations

import io
import json
import re
import wave
from dataclasses import dataclass
from pathlib import Path
from typing import ClassVar, Final, Literal, Protocol, final

from pydantic import BaseModel, ConfigDict, JsonValue, RootModel, ValidationError

from .cache import AtomicCache, AtomicOutput
from .errors import ProviderError

TYPECAST_ORIGIN: Final = "https://api.typecast.ai"
PREVIEW_TEXT: Final = "안녕하세요. 선택한 목소리의 미리듣기입니다."


class RawModel(BaseModel):
    model_config: ClassVar[ConfigDict] = ConfigDict(extra="ignore", frozen=True)
    version: str | None = None
    model_id: str | None = None
    emotions: tuple[str, ...] = ()


class RawVoice(BaseModel):
    model_config: ClassVar[ConfigDict] = ConfigDict(extra="ignore", frozen=True)
    voice_id: str | int | None = None
    voice_name: str | None = None
    name: str | None = None
    description: str | None = None
    gender: str | None = None
    age: str | None = None
    age_group: str | None = None
    use_cases: tuple[str, ...] = ()
    voice_type: str | None = None
    recommended_languages: tuple[str, ...] = ()
    languages: tuple[str, ...] = ()
    models: tuple[RawModel, ...] = ()
    emotions: tuple[str, ...] = ()
    is_favorited: bool = False


class SnapshotVoice(BaseModel):
    model_config: ClassVar[ConfigDict] = ConfigDict(extra="forbid", frozen=True)
    voice_id: str
    verified_language: Literal["korean", "unknown"]
    korean_name: str


class Snapshot(BaseModel):
    model_config: ClassVar[ConfigDict] = ConfigDict(extra="ignore", frozen=True)
    schemaVersion: Literal[1]
    voices: tuple[SnapshotVoice, ...]


class RawCatalog(RootModel[tuple[JsonValue, ...]]):
    model_config: ClassVar[ConfigDict] = ConfigDict(frozen=True)


class UnifiedVoice(BaseModel):
    model_config: ClassVar[ConfigDict] = ConfigDict(frozen=True, populate_by_name=True)
    provider: Literal["typecast"] = "typecast"
    id: str
    label: str
    description: str | None
    gender: str
    age: str
    use_cases: tuple[str, ...]
    languages: tuple[str, ...]
    language_bucket: str
    models: tuple[str, ...]
    emotions: tuple[str, ...]
    model_emotions: tuple[tuple[str, tuple[str, ...]], ...]
    voice_type: str | None
    source: Literal["typecast"] = "typecast"
    tags: tuple[str, ...]
    is_favorite: bool


class TypecastResponseLike(Protocol):
    status_code: int
    content: bytes
    content_type: str | None


class TypecastExchange(Protocol):
    async def request(self, method: str, path: str, *, headers: tuple[tuple[str, str], ...], content: bytes | None = None) -> TypecastResponseLike: ...


@dataclass(frozen=True, slots=True)
class TypecastResponse:
    status_code: int
    content: bytes
    content_type: str | None


@dataclass(frozen=True, slots=True)
class TypecastStorage:
    snapshot_path: Path
    cache: AtomicCache
    output: AtomicOutput


@dataclass(frozen=True, slots=True)
class TypecastGeneration:
    voice_id: str
    text: str
    output_name: str
    speed: float = 1.0
    pitch: float = 0.0
    emotion: str = "normal"
    max_chars: int = 400
    model: str = "ssfm-v21"
    emotion_type: str = "preset"
    emotion_intensity: float = 1.0


@final
class TypecastAdapter:
    def __init__(self, api_key: str, exchange: TypecastExchange, storage: TypecastStorage) -> None:
        if not api_key:
            raise ProviderError("API_KEY_MISSING", "Typecast credential is not configured.", "typecast")
        self._key = api_key
        self._exchange = exchange
        self._storage = storage

    async def catalog(self) -> tuple[UnifiedVoice, ...]:
        response = await self._exchange.request("GET", "/v2/voices", headers=self._headers())
        self._check_response(response)
        try:
            raw = RawCatalog.model_validate_json(response.content).root
        except ValidationError as error:
            raise ProviderError("MALFORMED_RESPONSE", "Typecast returned invalid catalog data.", "typecast") from error
        snapshot = self._snapshot()
        voices: list[UnifiedVoice] = []
        seen: set[str] = set()
        for candidate in raw:
            try:
                voice = RawVoice.model_validate(candidate)
            except ValidationError:
                continue
            if not isinstance(voice.voice_id, str):
                continue
            identifier = voice.voice_id.strip()
            if not identifier or identifier in seen:
                continue
            seen.add(identifier)
            voices.append(_normalize(voice, identifier, snapshot.get(identifier)))
        return tuple(voices)

    async def preview(self, voice_id: str, output_name: str) -> Path:
        voice = await self._resolve(voice_id)
        model = voice.models[0] if voice.models else "ssfm-v21"
        key = f"typecast:{voice.id}:{model}:kor:preview-v1"
        cached = self._storage.cache.get(key)
        if cached is not None:
            try:
                _ = _wav_params(cached)
            except ProviderError as error:
                if error.code != "INVALID_AUDIO":
                    raise
                cached = None
        if cached is None:
            request = TypecastGeneration(voice.id, PREVIEW_TEXT, output_name, model=model)
            cached = await self._synthesize(voice, PREVIEW_TEXT, request)
            _ = self._storage.cache.put(key, cached)
        return self._storage.output.publish(output_name, cached)

    async def generate(self, request: TypecastGeneration) -> Path:
        if not 0.5 <= request.speed <= 2.0 or not -12 <= request.pitch <= 12 or not 5 <= request.max_chars <= 5000 or request.emotion_type not in {"preset", "smart"} or not 0.0 <= request.emotion_intensity <= 2.0:
            raise ProviderError("INVALID_OPTION", "Typecast generation option is outside the allowed range.", "typecast")
        voice = await self._resolve(request.voice_id)
        model_emotions = dict(voice.model_emotions)
        if request.model not in model_emotions or (request.emotion_type == "preset" and request.emotion not in model_emotions[request.model]):
            code = "UNSUPPORTED_MODEL" if request.model not in model_emotions else "UNSUPPORTED_EMOTION"
            raise ProviderError(code, "Typecast voice does not support the selected option.", "typecast")
        chunks = _split_text(request.text, min(request.max_chars, 2000))
        audio = [await self._synthesize(voice, text, request) for text in chunks]
        return self._storage.output.publish(request.output_name, _join_wav(audio))

    async def _resolve(self, voice_id: str) -> UnifiedVoice:
        for voice in await self.catalog():
            if voice.id == voice_id:
                return voice
        raise ProviderError("VOICE_NOT_FOUND", "Typecast voice is unavailable.", "typecast")

    async def _synthesize(self, voice: UnifiedVoice, text: str, request: TypecastGeneration) -> bytes:
        prompt: dict[str, str | float] = {"emotion_type": request.emotion_type, "emotion_intensity": request.emotion_intensity}
        if request.emotion_type == "preset":
            prompt["emotion_preset"] = request.emotion
        payload = {"voice_id": voice.id, "text": text, "model": request.model, "language": "kor", "prompt": prompt, "output": {"audio_format": "wav", "audio_tempo": request.speed, "audio_pitch": request.pitch}}
        response = await self._exchange.request("POST", "/v1/text-to-speech", headers=self._headers() + (("Content-Type", "application/json"),), content=json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode())
        self._check_response(response)
        if response.content[:128].lstrip().startswith((b"{", b"[")) or (response.content_type is not None and "json" in response.content_type.lower()):
            raise ProviderError("UNEXPECTED_CONTENT", "Typecast returned non-audio content.", "typecast")
        _ = _wav_params(response.content)
        return response.content

    def _headers(self) -> tuple[tuple[str, str], ...]:
        return (("X-API-KEY", self._key),)

    def _snapshot(self) -> dict[str, SnapshotVoice]:
        try:
            parsed = Snapshot.model_validate_json(self._storage.snapshot_path.read_bytes())
        except (OSError, ValidationError) as error:
            raise ProviderError("SNAPSHOT_INVALID", "Typecast metadata snapshot is unavailable.", "typecast") from error
        return {item.voice_id: item for item in parsed.voices}

    @staticmethod
    def _check_response(response: TypecastResponseLike) -> None:
        status = response.status_code
        mapping = {400: "PROVIDER_REJECTED", 401: "AUTHENTICATION_FAILED", 402: "QUOTA_EXCEEDED", 403: "AUTHENTICATION_FAILED", 404: "VOICE_NOT_FOUND", 422: "PROVIDER_REJECTED", 429: "RATE_LIMITED"}
        if status in mapping:
            raise ProviderError(mapping[status], "Typecast rejected the request.", "typecast", status == 429)
        if status >= 500:
            raise ProviderError("PROVIDER_UNAVAILABLE", "Typecast is unavailable.", "typecast", True)
        if status >= 400:
            raise ProviderError("PROVIDER_REJECTED", "Typecast rejected the request.", "typecast")
        sniff = response.content[:128].lstrip().lower()
        if sniff.startswith((b"<html", b"<!doctype", b"{")) and response.content_type != "application/json":
            raise ProviderError("UNEXPECTED_CONTENT", "Typecast returned unexpected content.", "typecast")


def _normalize(raw: RawVoice, identifier: str, verified: SnapshotVoice | None) -> UnifiedVoice:
    live_languages = tuple(dict.fromkeys(item.strip() for item in (*raw.languages, *raw.recommended_languages) if item.strip()))
    languages = live_languages + (("kor",) if verified is not None and verified.verified_language == "korean" else ())
    korean = any(item.lower().replace("_", "-") in {"ko", "kor", "ko-kr", "korean"} for item in languages)
    english = any(item.lower().replace("_", "-") in {"en", "eng", "en-us", "english"} for item in languages)
    bucket = "multilingual" if korean and english else "korean" if korean else "english" if english else "unknown"
    model_values: list[str] = []
    model_emotions: list[tuple[str, tuple[str, ...]]] = []
    for item in raw.models:
        value = item.version or item.model_id
        if value is not None and value.strip():
            model_values.append(value)
            clean_emotions = tuple(dict.fromkeys(emotion.strip() for emotion in item.emotions if emotion.strip()))
            model_emotions.append((value, clean_emotions))
    models = tuple(dict.fromkeys(model_values))
    emotions = tuple(dict.fromkeys(emotion.strip() for emotion in (*raw.emotions, *(emotion for model in raw.models for emotion in model.emotions)) if emotion.strip()))
    use_cases = tuple(dict.fromkeys(_use_case(item) for item in raw.use_cases if item.strip()))
    return UnifiedVoice(id=identifier, label=raw.voice_name or raw.name or (verified.korean_name if verified else identifier), description=raw.description, gender=(raw.gender or "neutral").lower(), age=(raw.age or raw.age_group or "unknown").lower(), use_cases=use_cases, languages=languages, language_bucket=bucket, models=models, emotions=emotions, model_emotions=tuple(model_emotions), voice_type=raw.voice_type, tags=use_cases, is_favorite=raw.is_favorited)


def _use_case(value: str) -> str:
    lowered = value.strip().lower().replace("_", "-")
    if lowered in {"ads", "advertisement", "advertising", "광고"}:
        return "Ads"
    if lowered in {"e-learning", "elearning", "education", "교육"}:
        return "E-learning"
    return value.strip()


def _split_text(text: str, maximum: int) -> tuple[str, ...]:
    clean = text.strip()
    if not clean:
        raise ProviderError("INVALID_TEXT", "Typecast text is empty.", "typecast")
    sentences = [match.group(0).strip() for match in re.finditer(r".*?(?:[.!?。！？]+(?:\s+|$)|$)", clean, re.DOTALL) if match.group(0).strip()]
    chunks: list[str] = []
    for sentence in sentences:
        chunks.extend(sentence[index:index + maximum].strip() for index in range(0, len(sentence), maximum) if sentence[index:index + maximum].strip())
    return tuple(chunks)


def _wav_params(data: bytes) -> tuple[int, int, int, bytes]:
    try:
        with wave.open(io.BytesIO(data), "rb") as stream:
            frames = stream.readframes(stream.getnframes())
            if not frames:
                raise ProviderError("INVALID_AUDIO", "Typecast returned empty WAV audio.", "typecast")
            return stream.getnchannels(), stream.getsampwidth(), stream.getframerate(), frames
    except (wave.Error, EOFError) as error:
        raise ProviderError("INVALID_AUDIO", "Typecast returned invalid WAV audio.", "typecast") from error


def _join_wav(parts: list[bytes]) -> bytes:
    parsed = [_wav_params(part) for part in parts]
    if not parsed or any(item[:3] != parsed[0][:3] for item in parsed[1:]):
        raise ProviderError("INCOMPATIBLE_AUDIO", "Typecast WAV chunks are incompatible.", "typecast")
    target = io.BytesIO()
    with wave.open(target, "wb") as stream:
        stream.setnchannels(parsed[0][0])
        stream.setsampwidth(parsed[0][1])
        stream.setframerate(parsed[0][2])
        stream.writeframes(b"".join(item[3] for item in parsed))
    return target.getvalue()
