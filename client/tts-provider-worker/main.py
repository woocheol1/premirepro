from __future__ import annotations

import json
import os
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Final, Protocol, final
from urllib.parse import urlsplit

import anyio
from pydantic import BaseModel, JsonValue, TypeAdapter, ValidationError

if __package__ is None or __package__ == "":
    sys.path.insert(0, str(Path(__file__).parents[2]))
    __package__ = "client.tts-provider-worker"

from .cache import AtomicCache, AtomicOutput
from .contracts import (
    Command,
    ErrorBody,
    ErrorEnvelope,
    Provider,
    StatusResult,
    SuccessEnvelope,
    WorkerRequest,
)
from .elevenlabs import ElevenLabsAdapter, Reply
from .errors import ProviderError
from .http_client import Httpx2Transport, ProviderHttpClient
from .typecast import (
    TypecastAdapter,
    TypecastGeneration,
    TypecastResponseLike,
    TypecastStorage,
)


JSON_ADAPTER: Final[TypeAdapter[JsonValue]] = TypeAdapter(JsonValue)
OUTPUT_CAP: Final = 25 * 1024 * 1024


class WorkerResult(Protocol):
    def to_json(self) -> dict[str, JsonValue]: ...


@dataclass(frozen=True, slots=True)
class CatalogResult:
    provider: Provider
    voices: tuple[JsonValue, ...]

    def to_json(self) -> dict[str, JsonValue]:
        return {"provider": self.provider.value, "voices": list(self.voices)}


@dataclass(frozen=True, slots=True)
class AudioResult:
    provider: Provider
    path: Path
    size: int

    def to_json(self) -> dict[str, JsonValue]:
        return {"provider": self.provider.value, "path": str(self.path), "bytes": self.size}


@dataclass(frozen=True, slots=True)
class SavedVoiceResult:
    voice_id: str

    def to_json(self) -> dict[str, JsonValue]:
        return {"provider": Provider.ELEVENLABS.value, "voice_id": self.voice_id}


class ElevenReply(BaseModel):
    """Mutable structural reply required by the ElevenLabs adapter protocol."""

    status_code: int
    json_body: JsonValue | None
    content: bytes
    content_type: str


class TypecastReply(BaseModel):
    """Mutable structural reply required by the Typecast adapter protocol."""

    status_code: int
    content: bytes
    content_type: str | None


@final
class ElevenTransport:
    def __init__(self) -> None:
        self._transport: Httpx2Transport = Httpx2Transport()

    async def request(
        self,
        method: str,
        path: str,
        *,
        headers: dict[str, str],
        json_body: JsonValue | None = None,
        response_cap: int,
    ) -> Reply:
        is_cdn = path.startswith("https://storage.googleapis.com/eleven-public-cdn/")
        if (not is_cdn and (not path.startswith("/") or path.startswith("//"))) or (is_cdn and not urlsplit(path).path.startswith("/")):
            raise ProviderError("UNSAFE_HOST", "Provider path is not allowed.", "elevenlabs")
        content = None if json_body is None else json.dumps(json_body, separators=(",", ":")).encode()
        pairs = tuple((key, value) for key, value in headers.items() if not is_cdn or key.lower() != "xi-api-key")
        if content is not None:
            pairs += (("Content-Type", "application/json"),)
        reply = await self._transport.request(
            method,
            path if is_cdn else "https://api.elevenlabs.io" + path,
            response_cap,
            pairs,
            content,
        )
        parsed: JsonValue | None = None
        if reply.content and "json" in (reply.content_type or "").lower():
            try:
                parsed = JSON_ADAPTER.validate_json(reply.content)
            except ValidationError:
                parsed = None
        return ElevenReply(status_code=reply.status_code, json_body=parsed, content=reply.content, content_type=reply.content_type or "")


@final
class TypecastTransport:
    def __init__(self, client: ProviderHttpClient) -> None:
        self._client: ProviderHttpClient = client

    async def request(
        self,
        method: str,
        path: str,
        *,
        headers: tuple[tuple[str, str], ...],
        content: bytes | None = None,
    ) -> TypecastResponseLike:
        reply = await self._client.request(method, path, headers=headers, content=content)
        return TypecastReply(status_code=reply.status_code, content=reply.content,
                             content_type=reply.content_type)


def managed_root() -> Path:
    base = os.environ.get("LOCALAPPDATA") if os.name == "nt" else os.environ.get("XDG_DATA_HOME")
    root = Path(base) if base else Path.home() / ".local" / "share"
    return root / "TFAgent" / "tts" / "provider-output"


def _model_json(model_json: str) -> JsonValue:
    return JSON_ADAPTER.validate_json(model_json)


async def _dispatch_typecast(request: WorkerRequest, root: Path, output_name: str) -> WorkerResult:
    storage = TypecastStorage(
        Path(__file__).parent / "data" / "typecast-voice-metadata.json",
        AtomicCache(root / "cache"),
        AtomicOutput(root, OUTPUT_CAP),
    )
    exchange = TypecastTransport(ProviderHttpClient("https://api.typecast.ai", response_cap=OUTPUT_CAP))
    adapter = TypecastAdapter(os.environ.get("TYPECAST_API_KEY", "").strip(), exchange, storage)
    voices = await adapter.catalog()
    match request.command:  # noqa: MATCH_OK -- every Command member is handled exhaustively.
        case Command.CATALOG:
            return CatalogResult(Provider.TYPECAST, tuple(_model_json(voice.model_dump_json()) for voice in voices))
        case Command.PREVIEW:
            path = await adapter.preview(request.voice_id or "", output_name)
        case Command.GENERATE:
            voice = next((item for item in voices if item.id == request.voice_id), None)
            if voice is None:
                raise ProviderError("VOICE_NOT_FOUND", "Typecast voice is unavailable.", "typecast")
            if request.voice_name is not None and request.voice_name != voice.label:
                raise ProviderError("VOICE_PROVIDER_MISMATCH", "Typecast voice identity does not match the catalog.", "typecast")
            generated = TypecastGeneration(
                request.voice_id or "",
                request.text or "",
                output_name,
                request.speed if request.speed is not None else 1,
                request.pitch if request.pitch is not None else 0,
                request.emotion_preset or (voice.emotions[0] if voice.emotions else "normal"),
                request.split_max_chars or 400,
                request.model or (voice.models[0] if voice.models else "ssfm-v21"),
                request.emotion_type or "preset",
                request.emotion_intensity if request.emotion_intensity is not None else 1,
            )
            path = await adapter.generate(generated)
        case Command.STATUS | Command.SAVE_SHARED:
            raise ProviderError("INVALID_REQUEST", "Command is unavailable for Typecast.", "typecast")
    return AudioResult(Provider.TYPECAST, path, path.stat().st_size)


async def _dispatch_elevenlabs(request: WorkerRequest, root: Path, output_name: str) -> WorkerResult:
    transport = ElevenTransport()
    voices = await ElevenLabsAdapter(transport).catalog()
    adapter = ElevenLabsAdapter(transport, catalog_voices=voices)
    match request.command:  # noqa: MATCH_OK -- every Command member is handled exhaustively.
        case Command.CATALOG:
            return CatalogResult(Provider.ELEVENLABS, tuple(voices))
        case Command.PREVIEW:
            audio = await adapter.preview(request.voice_id or "")
        case Command.GENERATE:
            voice = next((item for item in voices if item.get("id") == request.voice_id), None)
            if voice is None:
                raise ProviderError("VOICE_NOT_FOUND", "ElevenLabs voice is unavailable.", "elevenlabs")
            if request.voice_name is not None and request.voice_name != str(voice.get("name") or ""):
                raise ProviderError("VOICE_PROVIDER_MISMATCH", "ElevenLabs voice name does not match the catalog.", "elevenlabs")
            if request.source is not None and request.source != str(voice.get("source") or "saved"):
                raise ProviderError("VOICE_PROVIDER_MISMATCH", "ElevenLabs voice source does not match the catalog.", "elevenlabs")
            actual_owner = str(voice.get("publicOwnerId") or voice.get("public_owner_id") or "")
            if request.public_owner_id is not None and request.public_owner_id != actual_owner:
                raise ProviderError("VOICE_PROVIDER_MISMATCH", "ElevenLabs shared voice owner does not match the catalog.", "elevenlabs")
            audio = await adapter.generate(
                request.voice_id or "",
                request.text or "",
                source=str(voice.get("source", "saved")),
                public_owner_id=str(voice.get("public_owner_id") or "") or None,
                stability=request.stability if request.stability is not None else 0.5,
                similarity_boost=request.similarity if request.similarity is not None else 0.75,
                style=request.style or 0,
                speed=request.speed or 1,
                speaker_boost=request.speaker_boost is not False,
                normalization=request.normalization or "auto",
                model=request.model or "eleven_multilingual_v2",
                output_format=request.output_format or "mp3_44100_128",
            )
        case Command.SAVE_SHARED:
            saved_id = await adapter.save_shared(
                request.voice_id or "",
                request.public_owner_id or "",
                request.new_name or "",
            )
            return SavedVoiceResult(saved_id)
        case Command.STATUS:
            raise ProviderError("INVALID_REQUEST", "Command is unavailable for ElevenLabs.", "elevenlabs")
    path = AtomicOutput(root, OUTPUT_CAP).publish(output_name, audio)
    return AudioResult(Provider.ELEVENLABS, path, path.stat().st_size)


async def dispatch(request: WorkerRequest) -> WorkerResult:
    provider = request.provider
    if provider is None:
        raise ProviderError("INVALID_REQUEST", "Provider is required.")
    root = managed_root()
    output_name = request.output_path or ("preview.wav" if provider is Provider.TYPECAST else "preview.mp3")
    match provider:  # noqa: MATCH_OK -- every Provider member is handled exhaustively.
        case Provider.TYPECAST:
            return await _dispatch_typecast(request, root, output_name)
        case Provider.ELEVENLABS:
            return await _dispatch_elevenlabs(request, root, output_name)


def handle(request: WorkerRequest) -> SuccessEnvelope:
    if request.command is Command.STATUS:
        return SuccessEnvelope(
            result=StatusResult(
                typecast_key_present=bool(os.environ.get("TYPECAST_API_KEY")),
                elevenlabs_key_present=bool(os.environ.get("ELEVENLABS_API_KEY")),
            )
        )
    provider = request.provider
    if provider is None:
        raise ProviderError("INVALID_REQUEST", "Provider is required.")
    key_name = "TYPECAST_API_KEY" if provider is Provider.TYPECAST else "ELEVENLABS_API_KEY"
    if not os.environ.get(key_name, "").strip():
        raise ProviderError("API_KEY_MISSING", "Provider credential is not configured.", provider.value)
    return SuccessEnvelope(result=anyio.run(dispatch, request).to_json())


def error_json(error: ProviderError) -> str:
    body = ErrorBody(
        code=error.code,
        message=error.message,
        provider=error.provider,
        retryable=error.retryable,
    )
    return ErrorEnvelope(error=body).model_dump_json(exclude_none=True)


def main() -> int:
    try:
        raw = sys.stdin.buffer.read(64 * 1024 + 1)
        if len(raw) > 64 * 1024:
            raise ProviderError("INVALID_REQUEST", "Request exceeded the size limit.")
        request = WorkerRequest.model_validate_json(raw)
        output = handle(request).model_dump_json(exclude_none=True)
    except (ValidationError, UnicodeDecodeError):
        output = error_json(ProviderError("INVALID_REQUEST", "Request is invalid."))
    except ProviderError as error:
        output = error_json(error)
    _ = sys.stdout.write(output + "\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
