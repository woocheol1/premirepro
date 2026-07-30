from __future__ import annotations

import importlib
import sys
from dataclasses import dataclass
from pathlib import Path

import pytest
from pydantic import JsonValue


sys.path.insert(0, str(Path(__file__).parents[2]))
eleven = importlib.import_module("client.tts-provider-worker.elevenlabs")


@dataclass(frozen=True, slots=True)
class Reply:
    status_code: int = 200
    json_body: JsonValue | None = None
    content: bytes = b""
    content_type: str = "application/json"


class FakeTransport:
    __slots__ = ("replies", "calls")
    def __init__(self, replies: list[Reply]) -> None:
        self.replies = list(replies)
        self.calls: list[dict[str, JsonValue]] = []

    async def request(self, method: str, path: str, *, headers: dict[str, str], json_body: JsonValue | None = None, response_cap: int) -> Reply:
        self.calls.append({"method": method, "path": path, "headers": headers, "json": json_body, "cap": response_cap})
        return self.replies.pop(0)


def saved(voice_id: str, **extra: JsonValue) -> dict[str, JsonValue]:
    return {"voice_id": voice_id, "name": f"Saved {voice_id}", "labels": {"gender": "female", "age": "young", "use_case": "narration", "language": "en-US"}, **extra}


def shared(voice_id: str, **extra: JsonValue) -> dict[str, JsonValue]:
    return {"voice_id": voice_id, "name": f"Shared {voice_id}", "gender": "male", "age": "middle_aged", "use_case": "conversational", "language": "ko-KR", "public_owner_id": "owner-1", **extra}


@pytest.mark.anyio
async def test_catalog_paginates_dedupes_and_normalizes(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ELEVENLABS_API_KEY", "sentinel-secret")
    wire = FakeTransport([
        Reply(json_body={"voices": [saved("same", verified_languages=[{"locale": "en-US"}])], "has_more": True, "next_page_token": "n2"}),
        Reply(json_body={"voices": [saved("saved2")], "has_more": False}),
        Reply(json_body={"voices": [shared("same"), shared("shared2", sharing={"public_owner_id": "nested-owner"}, verified_languages=[{"locale": "ko-KR"}, {"locale": "en-US"}])], "has_more": False}),
    ])
    voices = await eleven.ElevenLabsAdapter(wire).catalog()
    assert [v["id"] for v in voices] == ["same", "saved2", "shared2"]
    assert voices[0]["source"] == "saved"
    assert voices[0]["publicOwnerId"] == "owner-1"
    assert voices[0]["language"] == "multilingual"
    assert voices[0]["gender"] == "female"
    assert voices[2]["publicOwnerId"] == "nested-owner"
    assert voices[2]["language"] == "multilingual"
    assert voices[2]["gender"] == "male"
    assert all("sentinel-secret" not in str(v) for v in voices)
    assert "next_page_token=n2" in wire.calls[1]["path"]
    assert "page=0" in wire.calls[2]["path"]


@pytest.mark.anyio
async def test_saved_duplicate_keeps_saved_preview(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ELEVENLABS_API_KEY", "key")
    wire = FakeTransport([
        Reply(json_body={"voices": [saved("same", preview_url="https://api.elevenlabs.io/saved.mp3")], "has_more": False}),
        Reply(json_body={"voices": [shared("same", preview_url="https://api.elevenlabs.io/shared.mp3")], "has_more": False}),
        Reply(content=b"ID3" + b"s" * 64, content_type="audio/mpeg"),
    ])
    adapter = eleven.ElevenLabsAdapter(wire)
    await adapter.catalog()
    await adapter.preview("same")
    assert wire.calls[2]["path"] == "/saved.mp3"


@pytest.mark.anyio
async def test_catalog_skips_malformed_and_stops_token_cycle(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ELEVENLABS_API_KEY", "key")
    wire = FakeTransport([
        Reply(json_body={"voices": [{"name": "no id"}, saved("ok")], "has_more": True, "next_page_token": "loop"}),
        Reply(json_body={"voices": [], "has_more": True, "next_page_token": "loop"}),
        Reply(json_body={"voices": [], "has_more": True}),
    ])
    voices = await eleven.ElevenLabsAdapter(wire, max_pages=3).catalog()
    assert [v["id"] for v in voices] == ["ok"]
    assert len(wire.calls) == 3


@pytest.mark.anyio
async def test_catalog_caps_items_and_maps_bookmark_unknown_language(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ELEVENLABS_API_KEY", "key")
    french = saved("b")
    french["labels"] = {"language": "fr"}
    wire = FakeTransport([Reply(json_body={"voices": [saved("a", is_bookmarked=True), french], "has_more": False}), Reply(json_body={"voices": [], "has_more": False})])
    voices = await eleven.ElevenLabsAdapter(wire, max_items=1).catalog()
    assert len(voices) == 1 and voices[0]["favorite"] is True
    assert eleven._language(["fr"]) == "unknown"


@pytest.mark.anyio
async def test_catalog_rejects_bad_envelope_and_missing_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ELEVENLABS_API_KEY", raising=False)
    with pytest.raises(eleven.ProviderError, match="API key") as missing:
        await eleven.ElevenLabsAdapter(FakeTransport([])).catalog()
    assert missing.value.code == "API_KEY_MISSING"
    monkeypatch.setenv("ELEVENLABS_API_KEY", "key")
    with pytest.raises(eleven.ProviderError) as malformed:
        await eleven.ElevenLabsAdapter(FakeTransport([Reply(json_body={"voices": "wrong"})])).catalog()
    assert malformed.value.code == "VOICE_LIST_LOAD_FAILED"
    string_bool = FakeTransport([Reply(json_body={"voices": [], "has_more": "false"})])
    with pytest.raises(eleven.ProviderError) as strict:
        await eleven.ElevenLabsAdapter(string_bool).catalog()
    assert strict.value.code == "VOICE_LIST_LOAD_FAILED"


@pytest.mark.anyio
async def test_invalid_voice_ids_are_excluded_and_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ELEVENLABS_API_KEY", "key")
    wire = FakeTransport([Reply(json_body={"voices": [saved("../bad"), saved("good_ID-1")], "has_more": False}), Reply(json_body={"voices": [], "has_more": False})])
    voices = await eleven.ElevenLabsAdapter(wire).catalog()
    assert [voice["id"] for voice in voices] == ["good_ID-1"]
    with pytest.raises(eleven.ProviderError) as invalid:
        await eleven.ElevenLabsAdapter(FakeTransport([]), catalog_voices=[saved("bad id")]).generate("bad id", "x", source="saved")
    assert invalid.value.code == "VOICE_NOT_FOUND"


@pytest.mark.anyio
async def test_generate_direct_shared_payload_and_mp3_validation(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ELEVENLABS_API_KEY", "secret")
    wire = FakeTransport([Reply(content=b"ID3" + b"x" * 128, content_type="audio/mpeg")])
    adapter = eleven.ElevenLabsAdapter(wire, catalog_voices=[shared("v1")])
    audio = await adapter.generate("v1", "hello", source="shared", public_owner_id="owner-1", speed=1.2, stability=.4, similarity_boost=.8, style=.1, speaker_boost=True, normalization="auto")
    assert audio.startswith(b"ID3")
    call = wire.calls[0]
    assert call["path"].startswith("/v1/text-to-speech/v1?output_format=mp3_44100_128")
    assert call["json"] == {"text": "hello", "model_id": "eleven_multilingual_v2", "voice_settings": {"stability": .4, "similarity_boost": .8, "style": .1, "speed": 1.2, "use_speaker_boost": True}, "apply_text_normalization": "auto"}
    assert "optimize_streaming_latency" not in str(call["json"])


@pytest.mark.anyio
async def test_generate_rejects_ranges_identity_and_malformed_audio(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ELEVENLABS_API_KEY", "key")
    adapter = eleven.ElevenLabsAdapter(FakeTransport([]), catalog_voices=[saved("v")])
    with pytest.raises(eleven.ProviderError) as speed:
        await adapter.generate("v", "x", source="saved", speed=.69)
    assert speed.value.code == "INVALID_OPTIONS"
    with pytest.raises(eleven.ProviderError) as mismatch:
        await adapter.generate("v", "x", source="shared")
    assert mismatch.value.code == "VOICE_PROVIDER_MISMATCH"
    with pytest.raises(eleven.ProviderError) as absent:
        await adapter.generate("missing", "x", source="saved")
    assert absent.value.code == "VOICE_NOT_FOUND"
    bad = eleven.ElevenLabsAdapter(FakeTransport([Reply(content=b"{\"error\":true}", content_type="application/json")]), catalog_voices=[saved("v")])
    with pytest.raises(eleven.ProviderError) as audio:
        await bad.generate("v", "x", source="saved")
    assert audio.value.code == "GENERATION_FAILED"


@pytest.mark.anyio
async def test_preview_generation_fallback_and_explicit_save_only(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ELEVENLABS_API_KEY", "key")
    wire = FakeTransport([Reply(content=b"\xff\xfb" + b"x" * 128, content_type="audio/mpeg"), Reply(json_body={"voice_id": "saved-new"})])
    adapter = eleven.ElevenLabsAdapter(wire, catalog_voices=[shared("share")])
    audio = await adapter.preview("share")
    assert audio.startswith(b"\xff\xfb")
    assert len(wire.calls) == 1 and wire.calls[0]["method"] == "POST"
    result = await adapter.save_shared("share", "owner-1", " Clean name ")
    assert result == "saved-new"
    assert wire.calls[1]["path"] == "/v1/voices/add/owner-1/share"
    assert wire.calls[1]["json"] == {"new_name": "Clean name"}


@pytest.mark.anyio
async def test_preview_cache_then_allowlisted_url_priority(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ELEVENLABS_API_KEY", "key")
    mp3 = b"ID3" + b"c" * 64
    cached = eleven.ElevenLabsAdapter(FakeTransport([]), catalog_voices=[saved("cached")], cached_audio={"cached": mp3})
    assert await cached.preview("cached") == mp3
    wire = FakeTransport([Reply(content=b"ID3" + b"u" * 64, content_type="audio/mpeg")])
    remote = eleven.ElevenLabsAdapter(wire, catalog_voices=[saved("url", preview_url="https://api.elevenlabs.io/v1/preview/url?x=1")])
    await remote.preview("url")
    assert wire.calls[0]["method"] == "GET"
    assert wire.calls[0]["path"] == "/v1/preview/url?x=1"

    cdn_wire = FakeTransport([Reply(content=mp3, content_type="audio/mpeg")])
    cdn = eleven.ElevenLabsAdapter(cdn_wire, catalog_voices=[shared("cdn", preview_url="https://storage.googleapis.com/eleven-public-cdn/voices/cdn.mp3")])
    assert await cdn.preview("cdn") == mp3
    assert cdn_wire.calls[0]["path"] == "https://storage.googleapis.com/eleven-public-cdn/voices/cdn.mp3"
    assert all(call["method"] == "GET" for call in cdn_wire.calls)
    assert "xi-api-key" not in cdn_wire.calls[0]["headers"]

    for unsafe_url in (
        "https://storage.googleapis.com/arbitrary-bucket/voices/cdn.mp3",
        "https://storage.googleapis.com/eleven-public-cdn.evil/voices/cdn.mp3",
        "https://storage.googleapis.com/eleven-public-cdn-evil/voices/cdn.mp3",
    ):
        unsafe_wire = FakeTransport([Reply(status_code=404, json_body={"detail": {"status": "voice_not_added"}})])
        unsafe = eleven.ElevenLabsAdapter(unsafe_wire, catalog_voices=[shared("unsafe", preview_url=unsafe_url)])
        with pytest.raises(eleven.ProviderError) as blocked:
            await unsafe.preview("unsafe")
        assert blocked.value.code in {"SHARED_VOICE_SAVE_REQUIRED", "VOICE_NOT_FOUND"}
        assert all("storage.googleapis.com" not in str(call["path"]) for call in unsafe_wire.calls)

    malicious_wire = FakeTransport([Reply(status_code=404, json_body={"detail": {"status": "voice_not_added"}})])
    malicious = eleven.ElevenLabsAdapter(malicious_wire, catalog_voices=[shared("evil", preview_url="https://evil.example/preview.mp3")])
    with pytest.raises(eleven.ProviderError) as rejected:
        await malicious.preview("evil")
    assert rejected.value.code == "SHARED_VOICE_SAVE_REQUIRED"
    assert malicious_wire.calls[0]["method"] == "POST"
    assert all("evil.example" not in str(call["path"]) for call in malicious_wire.calls)
    invalid_cached = eleven.ElevenLabsAdapter(FakeTransport([]), cached_audio={"ghost": mp3})
    with pytest.raises(eleven.ProviderError) as identity:
        await invalid_cached.preview("ghost")
    assert identity.value.code == "VOICE_NOT_FOUND"


@pytest.mark.anyio
async def test_save_required_is_typed_but_never_mutates_automatically(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ELEVENLABS_API_KEY", "key")
    wire = FakeTransport([Reply(status_code=404, json_body={"detail": {"status": "voice_not_added"}})])
    adapter = eleven.ElevenLabsAdapter(wire, catalog_voices=[shared("v")])
    with pytest.raises(eleven.ProviderError) as required:
        await adapter.generate("v", "x", source="shared")
    assert required.value.code == "SHARED_VOICE_SAVE_REQUIRED"
    assert len(wire.calls) == 1
    assert "/voices/add/" not in wire.calls[0]["path"]


@pytest.mark.anyio
async def test_explicit_save_then_retry_uses_returned_id_exactly_once(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ELEVENLABS_API_KEY", "key")
    wire = FakeTransport([
        Reply(status_code=404, json_body={"detail": {"status": "voice_not_added"}}),
        Reply(json_body={"voice_id": "saved_new"}),
        Reply(content=b"ID3" + b"r" * 64, content_type="audio/mpeg"),
    ])
    adapter = eleven.ElevenLabsAdapter(wire, catalog_voices=[shared("shared_old")])
    audio = await adapter.generate_after_explicit_save("shared_old", "owner-1", "Saved name", "hello")
    assert audio.startswith(b"ID3")
    assert [call["method"] for call in wire.calls] == ["POST", "POST", "POST"]
    assert wire.calls[1]["path"] == "/v1/voices/add/owner-1/shared_old"
    assert "/v1/text-to-speech/saved_new?" in wire.calls[2]["path"]


@pytest.mark.anyio
async def test_explicit_save_flow_never_saves_on_generic_failure_or_retries_twice(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ELEVENLABS_API_KEY", "key")
    generic_wire = FakeTransport([Reply(status_code=500)])
    generic = eleven.ElevenLabsAdapter(generic_wire, catalog_voices=[shared("s")])
    with pytest.raises(eleven.ProviderError) as failure:
        await generic.generate_after_explicit_save("s", "owner-1", "Name", "hello")
    assert failure.value.code == "PROVIDER_UNAVAILABLE" and len(generic_wire.calls) == 1
    retry_wire = FakeTransport([Reply(status_code=404, json_body={"detail": {"status": "voice_not_added"}}), Reply(json_body={"voice_id": "saved"}), Reply(status_code=404)])
    retry = eleven.ElevenLabsAdapter(retry_wire, catalog_voices=[shared("s")])
    with pytest.raises(eleven.ProviderError):
        await retry.generate_after_explicit_save("s", "owner-1", "Name", "hello")
    assert len(retry_wire.calls) == 3


@pytest.mark.anyio
async def test_concurrency_429_is_distinct_and_generic_conflict_is_not_save_required(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ELEVENLABS_API_KEY", "key")
    concurrent = eleven.ElevenLabsAdapter(FakeTransport([Reply(status_code=429, json_body={"detail": {"status": "concurrent_requests"}})]), catalog_voices=[saved("v")])
    with pytest.raises(eleven.ProviderError) as limited:
        await concurrent.generate("v", "x", source="saved")
    assert limited.value.code == "CONCURRENCY_LIMITED"
    conflict = eleven.ElevenLabsAdapter(FakeTransport([Reply(status_code=409, json_body={"detail": {"status": "other"}})]), catalog_voices=[shared("s")])
    with pytest.raises(eleven.ProviderError) as rejected:
        await conflict.generate("s", "x", source="shared")
    assert rejected.value.code == "PROVIDER_REJECTED"


@pytest.mark.anyio
@pytest.mark.parametrize(("status", "code"), [(401, "AUTHENTICATION_FAILED"), (402, "QUOTA_EXCEEDED"), (404, "VOICE_NOT_FOUND"), (429, "RATE_LIMITED"), (500, "PROVIDER_UNAVAILABLE")])
async def test_sanitized_http_errors(monkeypatch: pytest.MonkeyPatch, status: int, code: str) -> None:
    monkeypatch.setenv("ELEVENLABS_API_KEY", "top-secret")
    adapter = eleven.ElevenLabsAdapter(FakeTransport([Reply(status_code=status, json_body={"detail": "top-secret raw"})]), catalog_voices=[saved("v")])
    with pytest.raises(eleven.ProviderError) as caught:
        await adapter.generate("v", "x", source="saved")
    assert caught.value.code == code
    assert "top-secret" not in str(caught.value)
