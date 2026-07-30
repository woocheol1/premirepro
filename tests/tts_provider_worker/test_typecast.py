from __future__ import annotations

import importlib
import io
import json
import wave
from pathlib import Path

import pytest
from pydantic import JsonValue

errors = importlib.import_module("client.tts-provider-worker.errors")
module = importlib.import_module("client.tts-provider-worker.typecast")
cache_module = importlib.import_module("client.tts-provider-worker.cache")
ProviderError = errors.ProviderError
TypecastAdapter = module.TypecastAdapter
TypecastResponse = module.TypecastResponse
TypecastStorage = module.TypecastStorage
TypecastGeneration = module.TypecastGeneration
AtomicCache = cache_module.AtomicCache
AtomicOutput = cache_module.AtomicOutput


def wav_bytes(frames: bytes = b"\x00\x00" * 40, *, rate: int = 16000) -> bytes:
    target = io.BytesIO()
    with wave.open(target, "wb") as stream:
        stream.setnchannels(1)
        stream.setsampwidth(2)
        stream.setframerate(rate)
        stream.writeframes(frames)
    return target.getvalue()


class FakeExchange:
    def __init__(self, responses: list[TypecastResponse]) -> None:
        self.responses = iter(responses)
        self.calls: list[tuple[str, str, tuple[tuple[str, str], ...], bytes | None]] = []

    async def request(self, method: str, path: str, *, headers: tuple[tuple[str, str], ...], content: bytes | None = None) -> TypecastResponse:
        self.calls.append((method, path, headers, content))
        return next(self.responses)


def adapter(tmp_path: Path, exchange: FakeExchange) -> TypecastAdapter:
    snapshot = tmp_path / "snapshot.json"
    snapshot.write_text(json.dumps({"schemaVersion": 1, "voices": [{"voice_id": "known", "verified_language": "korean", "korean_name": "알려짐"}]}), encoding="utf-8")
    storage = TypecastStorage(snapshot, AtomicCache(tmp_path / "cache"), AtomicOutput(tmp_path / "out", 2_000_000))
    return TypecastAdapter("sentinel-key", exchange, storage)


def voice_payload(identifier: str = "known") -> dict[str, JsonValue]:
    return {"voice_id": identifier, "voice_name": "Juwan", "gender": "male", "age": "young_adult", "use_cases": ["광고", "education"], "voice_type": "neural", "recommended_languages": ["eng"], "models": [{"version": "ssfm-v21", "emotions": ["normal", "happy", ""]}, {"version": "ssfm-v30", "emotions": ["sad"]}, {"version": "", "emotions": [""]}]}


@pytest.mark.anyio
async def test_catalog_when_bare_array_received_normalizes_and_snapshot_verifies_only_live_ids(tmp_path: Path) -> None:
    exchange = FakeExchange([TypecastResponse(200, json.dumps([voice_payload(), voice_payload("new"), voice_payload(), {"voice_name": "bad"}]).encode(), "application/json")])
    voices = await adapter(tmp_path, exchange).catalog()
    assert [voice.id for voice in voices] == ["known", "new"]
    assert voices[0].language_bucket == "multilingual"
    assert voices[0].models == ("ssfm-v21", "ssfm-v30") and voices[0].emotions == ("normal", "happy", "sad")
    assert voices[0].use_cases == ("Ads", "E-learning")
    assert voices[1].language_bucket == "english"
    assert exchange.calls[0][0:2] == ("GET", "/v2/voices")
    assert exchange.calls[0][2] == (("X-API-KEY", "sentinel-key"),)


@pytest.mark.anyio
@pytest.mark.parametrize("body", [b'{}', b'[{"voice_id":1}]', b'<html>bad</html>'])
async def test_catalog_when_response_is_malformed_rejects_or_excludes_invalid_items(tmp_path: Path, body: bytes) -> None:
    service = adapter(tmp_path, FakeExchange([TypecastResponse(200, body, "application/json")]))
    if body.startswith(b"["):
        assert await service.catalog() == ()
    else:
        with pytest.raises(ProviderError) as caught:
            await service.catalog()
        assert caught.value.code in {"MALFORMED_RESPONSE", "UNEXPECTED_CONTENT"}


@pytest.mark.anyio
async def test_generate_when_options_valid_sends_nested_prompt_and_concatenates_chunks(tmp_path: Path) -> None:
    catalog = TypecastResponse(200, json.dumps([voice_payload()]).encode(), "application/json")
    exchange = FakeExchange([catalog, TypecastResponse(200, wav_bytes(b"\x01\x00" * 4), "audio/wav"), TypecastResponse(200, wav_bytes(b"\x02\x00" * 4), "audio/wav")])
    options = TypecastGeneration("known", "첫 문장입니다. 둘째 문장입니다.", "voice.wav", 1.25, -2, "happy", 10)
    result = await adapter(tmp_path, exchange).generate(options)
    assert result.name == "voice.wav"
    bodies = [call[3] for call in exchange.calls[1:]]
    assert all(body is not None for body in bodies)
    posts = [json.loads(body) for body in bodies if body is not None]
    assert [item["text"] for item in posts] == ["첫 문장입니다.", "둘째 문장입니다."]
    assert posts[0]["prompt"] == {"emotion_type": "preset", "emotion_preset": "happy", "emotion_intensity": 1.0}
    assert posts[0]["output"] == {"audio_format": "wav", "audio_tempo": 1.25, "audio_pitch": -2}
    with wave.open(str(result), "rb") as stream:
        assert stream.readframes(stream.getnframes()) == b"\x01\x00" * 4 + b"\x02\x00" * 4


@pytest.mark.anyio
@pytest.mark.parametrize(("speed", "pitch", "emotion", "code"), [(0.49, 0, "normal", "INVALID_OPTION"), (1, 13, "normal", "INVALID_OPTION"), (1, 0, "angry", "UNSUPPORTED_EMOTION")])
async def test_generate_when_option_invalid_rejects_before_audio_call(tmp_path: Path, speed: float, pitch: float, emotion: str, code: str) -> None:
    exchange = FakeExchange([TypecastResponse(200, json.dumps([voice_payload()]).encode(), "application/json")])
    with pytest.raises(ProviderError) as caught:
        await adapter(tmp_path, exchange).generate(TypecastGeneration("known", "hello", "x.wav", speed, pitch, emotion, 100))
    assert caught.value.code == code
    expected_calls = 1 if code == "UNSUPPORTED_EMOTION" else 0
    assert len(exchange.calls) == expected_calls


@pytest.mark.anyio
async def test_preview_when_repeated_uses_provider_scoped_cache(tmp_path: Path) -> None:
    exchange = FakeExchange([TypecastResponse(200, json.dumps([voice_payload()]).encode(), "application/json"), TypecastResponse(200, wav_bytes(), "audio/wav"), TypecastResponse(200, json.dumps([voice_payload()]).encode(), "application/json")])
    service = adapter(tmp_path, exchange)
    first = await service.preview("known", "first.wav")
    second = await service.preview("known", "second.wav")
    assert first.read_bytes() == second.read_bytes() and len(exchange.calls) == 3


@pytest.mark.anyio
async def test_generate_when_chunks_incompatible_rejects_without_partial_final(tmp_path: Path) -> None:
    exchange = FakeExchange([TypecastResponse(200, json.dumps([voice_payload()]).encode(), "application/json"), TypecastResponse(200, wav_bytes(rate=16000), "audio/wav"), TypecastResponse(200, wav_bytes(rate=22050), "audio/wav")])
    with pytest.raises(ProviderError) as caught:
        await adapter(tmp_path, exchange).generate(TypecastGeneration("known", "one. two.", "bad.wav", 1, 0, "normal", 5))
    assert caught.value.code == "INCOMPATIBLE_AUDIO"
    assert not (tmp_path / "out" / "bad.wav").exists()


@pytest.mark.anyio
async def test_generate_when_success_status_contains_json_error_rejects_without_raw_body(tmp_path: Path) -> None:
    exchange = FakeExchange([TypecastResponse(200, json.dumps([voice_payload()]).encode(), "application/json"), TypecastResponse(200, b'{"detail":"raw-secret"}', "application/json")])
    with pytest.raises(ProviderError) as caught:
        await adapter(tmp_path, exchange).generate(TypecastGeneration("known", "hello", "bad.wav"))
    assert caught.value.code == "UNEXPECTED_CONTENT"
    assert "raw-secret" not in str(caught.value)
    assert not (tmp_path / "out" / "bad.wav").exists()


@pytest.mark.anyio
async def test_generate_rejects_emotion_supported_only_by_a_different_model(tmp_path: Path) -> None:
    exchange = FakeExchange([TypecastResponse(200, json.dumps([voice_payload()]).encode(), "application/json")])
    with pytest.raises(ProviderError) as caught:
        await adapter(tmp_path, exchange).generate(TypecastGeneration("known", "hello", "bad.wav", model="ssfm-v21", emotion="sad"))
    assert caught.value.code == "UNSUPPORTED_EMOTION"
    assert len(exchange.calls) == 1


@pytest.mark.anyio
async def test_generate_preserves_smart_emotion_type_and_intensity(tmp_path: Path) -> None:
    exchange = FakeExchange([TypecastResponse(200, json.dumps([voice_payload()]).encode(), "application/json"), TypecastResponse(200, wav_bytes(), "audio/wav")])
    request = TypecastGeneration("known", "hello", "smart.wav", emotion_type="smart", emotion_intensity=1.75)
    await adapter(tmp_path, exchange).generate(request)
    payload = json.loads(exchange.calls[1][3] or b"{}")
    assert payload["prompt"] == {"emotion_type": "smart", "emotion_intensity": 1.75}


@pytest.mark.anyio
@pytest.mark.parametrize(("emotion_type", "intensity"), [("invalid", 1.0), ("preset", -0.01), ("smart", 2.01)])
async def test_generate_rejects_invalid_emotion_contract_before_provider_audio(tmp_path: Path, emotion_type: str, intensity: float) -> None:
    exchange = FakeExchange([TypecastResponse(200, json.dumps([voice_payload()]).encode(), "application/json")])
    with pytest.raises(ProviderError) as caught:
        await adapter(tmp_path, exchange).generate(TypecastGeneration("known", "hello", "bad.wav", emotion_type=emotion_type, emotion_intensity=intensity))
    assert caught.value.code == "INVALID_OPTION"
    assert len(exchange.calls) == 0


@pytest.mark.anyio
async def test_preview_when_cache_contains_invalid_wav_regenerates_before_publish(tmp_path: Path) -> None:
    exchange = FakeExchange([TypecastResponse(200, json.dumps([voice_payload()]).encode(), "application/json"), TypecastResponse(200, wav_bytes(), "audio/wav")])
    service = adapter(tmp_path, exchange)
    service._storage.cache.put("typecast:known:ssfm-v21:kor:preview-v1", b"not-wav")
    result = await service.preview("known", "preview.wav")
    assert result.read_bytes().startswith(b"RIFF") and len(exchange.calls) == 2


@pytest.mark.anyio
async def test_generate_when_wav_has_zero_frames_rejects_without_partial_output(tmp_path: Path) -> None:
    exchange = FakeExchange([TypecastResponse(200, json.dumps([voice_payload()]).encode(), "application/json"), TypecastResponse(200, wav_bytes(b""), "audio/wav")])
    with pytest.raises(ProviderError) as caught:
        await adapter(tmp_path, exchange).generate(TypecastGeneration("known", "hello", "silent.wav"))
    assert caught.value.code == "INVALID_AUDIO"
    assert not (tmp_path / "out" / "silent.wav").exists()


@pytest.mark.anyio
@pytest.mark.parametrize(("length", "expected_chunks"), [(2000, 1), (2001, 2), (5000, 3)])
async def test_generate_never_sends_a_chunk_over_2000_characters(tmp_path: Path, length: int, expected_chunks: int) -> None:
    responses = [TypecastResponse(200, json.dumps([voice_payload()]).encode(), "application/json"), *[TypecastResponse(200, wav_bytes(), "audio/wav") for _ in range(expected_chunks)]]
    exchange = FakeExchange(responses)
    await adapter(tmp_path, exchange).generate(TypecastGeneration("known", "x" * length, "long.wav", max_chars=5000))
    payloads = [json.loads(call[3] or b"{}") for call in exchange.calls[1:]]
    assert len(payloads) == expected_chunks
    assert all(0 < len(payload["text"]) <= 2000 for payload in payloads)


@pytest.mark.anyio
@pytest.mark.parametrize(("status", "code"), [(400, "PROVIDER_REJECTED"), (401, "AUTHENTICATION_FAILED"), (402, "QUOTA_EXCEEDED"), (404, "VOICE_NOT_FOUND"), (422, "PROVIDER_REJECTED"), (429, "RATE_LIMITED"), (500, "PROVIDER_UNAVAILABLE")])
async def test_provider_status_when_received_maps_to_typed_error(tmp_path: Path, status: int, code: str) -> None:
    with pytest.raises(ProviderError) as caught:
        await adapter(tmp_path, FakeExchange([TypecastResponse(status, b'{"secret":"never echo"}', "application/json")])).catalog()
    assert caught.value.code == code and "never echo" not in str(caught.value)
