from __future__ import annotations

import os
import re
from collections.abc import Mapping, Sequence
from typing import Protocol, TypeGuard, final
from urllib.parse import quote
from urllib.parse import urlsplit

from pydantic import JsonValue

from .errors import ProviderError


class Reply(Protocol):
    status_code: int
    json_body: JsonValue | None
    content: bytes
    content_type: str


class AdapterTransport(Protocol):
    async def request(self, method: str, path: str, *, headers: dict[str, str], json_body: JsonValue | None = None, response_cap: int) -> Reply: ...


@final
class ElevenLabsAdapter:
    __slots__ = ("_transport", "_max_pages", "_max_items", "_voices", "_cached_audio", "_preview_paths")
    def __init__(self, transport: AdapterTransport, *, max_pages: int = 20, max_items: int = 2_000, catalog_voices: Sequence[Mapping[str, JsonValue]] = (), cached_audio: Mapping[str, bytes] | None = None) -> None:
        self._transport: AdapterTransport = transport
        self._max_pages: int = max(1, min(max_pages, 100))
        self._max_items: int = max(1, min(max_items, 10_000))
        normalized: list[dict[str, JsonValue]] = []
        for raw in catalog_voices:
            source = _text(raw.get("source")) or ("shared" if raw.get("public_owner_id") or raw.get("publicOwnerId") else "saved")
            voice = _normalize(raw, source)
            if voice is not None:
                normalized.append(voice)
        self._voices: dict[str, dict[str, JsonValue]] = {str(voice["id"]): voice for voice in normalized}
        self._cached_audio: dict[str, bytes] = dict(cached_audio or {})
        self._preview_paths: dict[str, str] = {}
        for raw in catalog_voices:
            self._remember_preview(raw, replace=_text(raw.get("source")) != "shared")

    def _headers(self) -> dict[str, str]:
        key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
        if not key:
            raise ProviderError("API_KEY_MISSING", "ElevenLabs API key is missing.", "elevenlabs")
        return {"xi-api-key": key, "accept": "application/json"}

    async def catalog(self) -> list[dict[str, JsonValue]]:
        headers = self._headers()
        saved = await self._saved_pages(headers)
        shared = await self._shared_pages(headers)
        merged: dict[str, dict[str, JsonValue]] = {}
        for raw in saved:
            self._remember_preview(raw, replace=True)
            voice = _normalize(raw, "saved")
            if voice is not None:
                merged[str(voice["id"])] = voice
        for raw in shared:
            self._remember_preview(raw, replace=False)
            voice = _normalize(raw, "shared")
            if voice is None:
                continue
            voice_id = str(voice["id"])
            if voice_id in merged:
                _merge_shared_metadata(merged[voice_id], voice)
            else:
                merged[voice_id] = voice
        self._voices = {voice_id: dict(voice) for voice_id, voice in merged.items()}
        return list(merged.values())[: self._max_items]

    async def _saved_pages(self, headers: dict[str, str]) -> list[Mapping[str, JsonValue]]:
        result: list[Mapping[str, JsonValue]] = []
        token: str | None = None
        seen: set[str] = set()
        for _ in range(self._max_pages):
            suffix = f"&next_page_token={quote(token, safe='')}" if token else ""
            payload = await self._json("GET", f"/v2/voices?page_size=100{suffix}", headers)
            has_more = _has_more(payload)
            result.extend(_voice_list(payload))
            if len(result) >= self._max_items or not has_more:
                break
            next_token = _text(payload.get("next_page_token"))
            if not next_token or next_token in seen:
                break
            seen.add(next_token)
            token = next_token
        return result[: self._max_items]

    async def _shared_pages(self, headers: dict[str, str]) -> list[Mapping[str, JsonValue]]:
        result: list[Mapping[str, JsonValue]] = []
        for page in range(self._max_pages):
            payload = await self._json("GET", f"/v1/shared-voices?page_size=100&page={page}", headers)
            has_more = _has_more(payload)
            batch = _voice_list(payload)
            result.extend(batch)
            if len(result) >= self._max_items or not has_more or not batch:
                break
        return result[: self._max_items]

    async def preview(self, voice_id: str) -> bytes:
        voice = self._identity(voice_id)
        cached = self._cached_audio.get(voice_id)
        if cached is not None:
            return _validate_mp3(cached, "SAMPLE_GENERATION_FAILED")
        preview_path = self._preview_paths.get(voice_id)
        if preview_path:
            headers = {"accept": "audio/mpeg"} if preview_path.startswith("https://storage.googleapis.com/") else {**self._headers(), "accept": "audio/mpeg"}
            reply = await self._transport.request("GET", preview_path, headers=headers, response_cap=5 * 1024 * 1024)
            self._raise_reply(reply)
            return _validate_mp3(reply.content, "SAMPLE_GENERATION_FAILED")
        return await self.generate(voice_id, "Hello. This is a voice preview.", source=str(voice.get("source", "saved")), public_owner_id=_text(voice.get("public_owner_id") or voice.get("publicOwnerId")))

    async def generate(self, voice_id: str, text: str, *, source: str, public_owner_id: str | None = None, stability: float = .5, similarity_boost: float = .75, style: float = 0, speed: float = 1, speaker_boost: bool = True, normalization: str = "auto", model: str = "eleven_multilingual_v2", output_format: str = "mp3_44100_128") -> bytes:
        voice = self._identity(voice_id)
        if source not in {"saved", "shared"} or voice.get("source") != source:
            raise ProviderError("VOICE_PROVIDER_MISMATCH", "Voice source does not match the catalog.", "elevenlabs")
        actual_owner = _text(voice.get("public_owner_id") or voice.get("publicOwnerId"))
        if source == "shared" and public_owner_id is not None and actual_owner != public_owner_id:
            raise ProviderError("VOICE_PROVIDER_MISMATCH", "Shared voice owner does not match the catalog.", "elevenlabs")
        if not text.strip() or not (.7 <= speed <= 1.2) or any(not 0 <= value <= 1 for value in (stability, similarity_boost, style)):
            raise ProviderError("INVALID_OPTIONS", "ElevenLabs generation options are invalid.", "elevenlabs")
        if normalization not in {"auto", "on", "off"} or model not in {"eleven_multilingual_v2", "eleven_flash_v2_5", "eleven_turbo_v2_5"} or output_format not in {"mp3_44100_128", "mp3_22050_32"}:
            raise ProviderError("INVALID_OPTIONS", "ElevenLabs generation options are invalid.", "elevenlabs")
        settings: dict[str, JsonValue] = {"stability": stability, "similarity_boost": similarity_boost, "style": style, "speed": speed, "use_speaker_boost": speaker_boost}
        body: dict[str, JsonValue] = {"text": text, "model_id": model, "voice_settings": settings, "apply_text_normalization": normalization}
        reply = await self._transport.request("POST", f"/v1/text-to-speech/{quote(voice_id, safe='')}?output_format={output_format}", headers={**self._headers(), "accept": "audio/mpeg"}, json_body=body, response_cap=20 * 1024 * 1024)
        if source == "shared" and reply.status_code == 404 and _error_marker(reply.json_body) in {"voice_not_added", "shared_voice_not_added"}:
            raise ProviderError("SHARED_VOICE_SAVE_REQUIRED", "Shared voice must be explicitly saved before generation.", "elevenlabs")
        self._raise_reply(reply)
        return _validate_mp3(reply.content, "GENERATION_FAILED")

    async def save_shared(self, voice_id: str, public_owner_id: str, new_name: str) -> str:
        voice = self._identity(voice_id)
        if voice.get("source") != "shared" or _text(voice.get("public_owner_id") or voice.get("publicOwnerId")) != public_owner_id:
            raise ProviderError("VOICE_PROVIDER_MISMATCH", "Shared voice identity does not match the catalog.", "elevenlabs")
        clean = " ".join(new_name.split())
        if not clean or len(clean) > 100:
            raise ProviderError("INVALID_OPTIONS", "Shared voice name is invalid.", "elevenlabs")
        payload = await self._json("POST", f"/v1/voices/add/{quote(public_owner_id, safe='')}/{quote(voice_id, safe='')}", self._headers(), {"new_name": clean})
        saved_id = _text(payload.get("voice_id"))
        if not _valid_id(saved_id):
            raise ProviderError("SHARED_VOICE_IMPORT_FAILED", "ElevenLabs returned an invalid saved voice.", "elevenlabs")
        return saved_id

    async def generate_after_explicit_save(self, voice_id: str, public_owner_id: str, new_name: str, text: str, *, stability: float = .5, similarity_boost: float = .75, style: float = 0, speed: float = 1, speaker_boost: bool = True, normalization: str = "auto", model: str = "eleven_multilingual_v2", output_format: str = "mp3_44100_128") -> bytes:
        try:
            return await self.generate(voice_id, text, source="shared", public_owner_id=public_owner_id, stability=stability, similarity_boost=similarity_boost, style=style, speed=speed, speaker_boost=speaker_boost, normalization=normalization, model=model, output_format=output_format)
        except ProviderError as error:
            if error.code != "SHARED_VOICE_SAVE_REQUIRED":
                raise
        saved_id = await self.save_shared(voice_id, public_owner_id, new_name)
        original = self._identity(voice_id)
        saved = dict(original)
        saved["id"] = saved_id
        saved["source"] = "saved"
        self._voices[saved_id] = saved
        return await self.generate(saved_id, text, source="saved", stability=stability, similarity_boost=similarity_boost, style=style, speed=speed, speaker_boost=speaker_boost, normalization=normalization, model=model, output_format=output_format)

    def _identity(self, voice_id: str) -> dict[str, JsonValue]:
        voice = self._voices.get(voice_id)
        if voice is None:
            raise ProviderError("VOICE_NOT_FOUND", "ElevenLabs voice was not found.", "elevenlabs")
        return voice

    def _remember_preview(self, raw: Mapping[str, JsonValue], *, replace: bool) -> None:
        voice_id = _text(raw.get("voice_id") or raw.get("voiceId") or raw.get("id"))
        preview = _text(raw.get("preview_url"))
        parts = urlsplit(preview)
        if not voice_id or (not replace and voice_id in self._preview_paths) or parts.scheme != "https" or not parts.path.startswith("/"):
            return
        if parts.netloc == "api.elevenlabs.io":
            self._preview_paths[voice_id] = parts.path + (f"?{parts.query}" if parts.query else "")
            return
        if parts.netloc == "storage.googleapis.com" and parts.path.startswith("/eleven-public-cdn/"):
            self._preview_paths[voice_id] = preview

    async def _json(self, method: str, path: str, headers: dict[str, str], body: JsonValue | None = None) -> Mapping[str, JsonValue]:
        reply = await self._transport.request(method, path, headers=headers, json_body=body, response_cap=2 * 1024 * 1024)
        self._raise_reply(reply)
        if not _is_mapping(reply.json_body):
            raise ProviderError("VOICE_LIST_LOAD_FAILED", "ElevenLabs returned an invalid response.", "elevenlabs")
        return reply.json_body

    @staticmethod
    def _raise_reply(reply: Reply) -> None:
        status = reply.status_code
        codes = {401: "AUTHENTICATION_FAILED", 403: "AUTHENTICATION_FAILED", 402: "QUOTA_EXCEEDED", 404: "VOICE_NOT_FOUND", 429: "RATE_LIMITED"}
        if status == 429 and "concurr" in _error_marker(reply.json_body):
            raise ProviderError("CONCURRENCY_LIMITED", "ElevenLabs concurrency limit was reached.", "elevenlabs", True)
        if status in codes:
            raise ProviderError(codes[status], "ElevenLabs request failed.", "elevenlabs", status == 429)
        if status >= 500:
            raise ProviderError("PROVIDER_UNAVAILABLE", "ElevenLabs is unavailable.", "elevenlabs", True)
        if status >= 400:
            raise ProviderError("PROVIDER_REJECTED", "ElevenLabs rejected the request.", "elevenlabs")


def _mapping(value: JsonValue | None) -> Mapping[str, JsonValue]:
    return value if _is_mapping(value) else {}


def _is_mapping(value: JsonValue | None) -> TypeGuard[dict[str, JsonValue]]:
    return isinstance(value, dict)


def _error_marker(value: JsonValue | None) -> str:
    payload = _mapping(value)
    detail = _mapping(payload.get("detail"))
    marker = detail.get("status") or detail.get("code") or payload.get("status") or payload.get("code")
    return _text(marker).lower()


def _mapping_list(value: JsonValue | None) -> list[Mapping[str, JsonValue]]:
    return [item for item in value if _is_mapping(item)] if isinstance(value, list) else []


def _voice_list(payload: Mapping[str, JsonValue]) -> list[Mapping[str, JsonValue]]:
    voices = payload.get("voices")
    if not isinstance(voices, list):
        raise ProviderError("VOICE_LIST_LOAD_FAILED", "ElevenLabs returned an invalid voice list.", "elevenlabs")
    return [item for item in voices if _is_mapping(item)]


def _has_more(payload: Mapping[str, JsonValue]) -> bool:
    value = payload.get("has_more", False)
    if not isinstance(value, bool):
        raise ProviderError("VOICE_LIST_LOAD_FAILED", "ElevenLabs returned invalid pagination metadata.", "elevenlabs")
    return value


def _normalize(raw: Mapping[str, JsonValue], source: str) -> dict[str, JsonValue] | None:
    voice_id = _text(raw.get("voice_id") or raw.get("voiceId") or raw.get("id"))
    if not _valid_id(voice_id):
        return None
    labels = _mapping(raw.get("labels"))
    sharing = _mapping(raw.get("sharing"))
    locales = [_text(item.get("locale")) for item in _mapping_list(raw.get("verified_languages"))]
    languages = [value for value in [*locales, _text(raw.get("language") or labels.get("language"))] if value]
    result: dict[str, JsonValue] = {"id": voice_id, "name": _text(raw.get("name")) or voice_id, "provider": "elevenlabs", "source": source, "publicOwnerId": _text(sharing.get("public_owner_id") or raw.get("public_owner_id") or raw.get("publicOwnerId")), "language": _language(languages), "languages": _json_strings(languages), "gender": _canonical(raw.get("gender") or labels.get("gender"), {"female", "male", "neutral"}), "age": _canonical(raw.get("age") or labels.get("age"), {"child", "teen", "young", "middle_aged", "old", "senior"}), "useCases": _json_strings(_strings(raw.get("use_cases") or raw.get("use_case") or labels.get("use_case"))), "models": _json_strings(_strings(raw.get("high_quality_base_model_ids") or raw.get("models"))), "emotions": _json_strings(_strings(raw.get("emotions"))), "tags": _json_strings(sorted(set(_strings(raw.get("tags")) + [str(v) for v in labels.values() if isinstance(v, str)]))), "favorite": bool(raw.get("is_bookmarked") or raw.get("is_favorite"))}
    return result


def _merge_shared_metadata(saved: dict[str, JsonValue], shared: Mapping[str, JsonValue]) -> None:
    if not saved.get("publicOwnerId") and shared.get("publicOwnerId"):
        saved["publicOwnerId"] = shared["publicOwnerId"]
    languages = sorted(set(_strings(saved.get("languages")) + _strings(shared.get("languages"))))
    saved["languages"] = _json_strings(languages)
    saved["language"] = _language(languages)


def _language(values: Sequence[str]) -> str:
    kinds = {"korean" if value.lower().replace("_", "-").split("-")[0] in {"ko", "kor", "korean"} else "english" if value.lower().replace("_", "-").split("-")[0] in {"en", "eng", "english"} else "other" for value in values}
    if len(kinds) > 1:
        return "multilingual"
    value = next(iter(kinds), "unknown")
    return "unknown" if value == "other" else value


def _strings(value: JsonValue | None) -> list[str]:
    if isinstance(value, str):
        return [value] if value.strip() else []
    return [item for item in value if isinstance(item, str) and item.strip()] if isinstance(value, list) else []


def _json_strings(values: Sequence[str]) -> list[JsonValue]:
    result: list[JsonValue] = []
    result.extend(values)
    return result


def _text(value: JsonValue | None) -> str:
    return value.strip() if isinstance(value, str) else ""


def _valid_id(value: str) -> bool:
    return re.fullmatch(r"[A-Za-z0-9_-]{1,128}", value) is not None


def _canonical(value: JsonValue | None, allowed: set[str]) -> str:
    text = _text(value).lower().replace("-", "_").replace(" ", "_")
    return text if text in allowed else "unknown"


def _validate_mp3(content: bytes, code: str) -> bytes:
    valid = content.startswith(b"ID3") or (len(content) >= 2 and content[0] == 0xFF and content[1] & 0xE0 == 0xE0)
    if not valid or len(content) < 32 or len(content) > 20 * 1024 * 1024:
        raise ProviderError(code, "ElevenLabs audio response was invalid.", "elevenlabs")
    return content
