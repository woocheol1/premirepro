from __future__ import annotations

import importlib
import socket
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest

errors = importlib.import_module("client.tts-provider-worker.errors")
http_boundary = importlib.import_module("client.tts-provider-worker.http_client")
ProviderError = errors.ProviderError
ProviderHttpClient = http_boundary.ProviderHttpClient
TransportResponse = http_boundary.TransportResponse


class FakeTransport:
    def __init__(self, responses: tuple[TransportResponse, ...]) -> None:
        self.responses = iter(responses)

    async def request(self, method: str, url: str, response_cap: int, headers: tuple[tuple[str, str], ...] = (), content: bytes | None = None) -> TransportResponse:
        return next(self.responses)


@pytest.mark.anyio
async def test_cross_host_redirect_when_received_is_rejected() -> None:
    transport = FakeTransport((TransportResponse(302, b"", "https://evil.example/x", None),))
    client = ProviderHttpClient("https://api.typecast.ai", transport=transport)
    with pytest.raises(ProviderError, match="redirect") as caught:
        await client.get("/v2/voices")
    assert caught.value.code == "UNSAFE_REDIRECT"


@pytest.mark.anyio
async def test_oversized_body_when_received_is_rejected() -> None:
    transport = FakeTransport((TransportResponse(200, b"x" * 17, None, "application/json"),))
    client = ProviderHttpClient("https://api.typecast.ai", transport=transport, response_cap=16)
    with pytest.raises(ProviderError) as caught:
        await client.get("/v2/voices")
    assert caught.value.code == "RESPONSE_TOO_LARGE"


@pytest.mark.parametrize(
    ("status", "body", "code", "retryable"),
    [(401, b"raw-auth-secret", "AUTHENTICATION_FAILED", False), (429, b"raw-limit-secret", "RATE_LIMITED", True), (402, b"raw-quota-secret", "QUOTA_EXCEEDED", False)],
)
@pytest.mark.anyio
async def test_provider_failure_when_mapped_does_not_expose_body(status: int, body: bytes, code: str, retryable: bool) -> None:
    transport = FakeTransport((TransportResponse(status, body, None, "application/json"),))
    client = ProviderHttpClient("https://api.typecast.ai", transport=transport)
    with pytest.raises(ProviderError) as caught:
        await client.get("/v2/voices")
    assert (caught.value.code, caught.value.retryable) == (code, retryable)
    assert body.decode() not in str(caught.value)


def test_non_https_origin_when_client_is_constructed_is_rejected() -> None:
    with pytest.raises(ProviderError) as caught:
        ProviderHttpClient("http://api.typecast.ai", transport=FakeTransport(()))
    assert caught.value.code == "UNSAFE_HOST"


class TimeoutTransport:
    async def request(self, method: str, url: str, response_cap: int, headers: tuple[tuple[str, str], ...] = (), content: bytes | None = None) -> TransportResponse:
        raise TimeoutError


class RecordingTransport:
    def __init__(self, responses: tuple[TransportResponse, ...]) -> None:
        self.responses = iter(responses)
        self.calls: list[tuple[str, str, tuple[tuple[str, str], ...], bytes | None]] = []

    async def request(self, method: str, url: str, response_cap: int, headers: tuple[tuple[str, str], ...] = (), content: bytes | None = None) -> TransportResponse:
        self.calls.append((method, url, headers, content))
        return next(self.responses)


@pytest.mark.anyio
async def test_authenticated_post_when_sent_forwards_body_without_exposing_sentinel() -> None:
    transport = RecordingTransport((TransportResponse(200, b"ok", None, "audio/wav"),))
    client = ProviderHttpClient("https://api.typecast.ai", transport=transport)
    result = await client.request("POST", "/v1/text-to-speech", headers=(("X-API-KEY", "sentinel-secret"),), content=b'{"text":"hello"}')
    assert result.content == b"ok"
    assert transport.calls == [("POST", "https://api.typecast.ai/v1/text-to-speech", (("X-API-KEY", "sentinel-secret"),), b'{"text":"hello"}')]
    assert "sentinel-secret" not in repr(result)


@pytest.mark.anyio
async def test_post_redirect_when_303_received_switches_to_get_and_drops_body() -> None:
    transport = RecordingTransport((TransportResponse(303, b"", "/result", None), TransportResponse(200, b"ok", None, "application/json")))
    client = ProviderHttpClient("https://api.typecast.ai", transport=transport)
    await client.request("POST", "/start", headers=(("X-API-KEY", "secret"),), content=b"payload")
    assert transport.calls[1][0] == "GET"
    assert transport.calls[1][3] is None


@pytest.mark.anyio
async def test_timeout_when_transport_hangs_is_typed_retryable_error() -> None:
    client = ProviderHttpClient("https://api.typecast.ai", transport=TimeoutTransport())
    with pytest.raises(ProviderError) as caught:
        await client.get("/v2/voices")
    assert (caught.value.code, caught.value.retryable) == ("PROVIDER_TIMEOUT", True)


@pytest.mark.anyio
async def test_same_origin_redirect_when_bounded_is_followed() -> None:
    transport = FakeTransport((TransportResponse(302, b"", "/final", None), TransportResponse(200, b"ok", None, "application/json")))
    client = ProviderHttpClient("https://api.typecast.ai", transport=transport)
    assert await client.get("/start") == b"ok"


@pytest.mark.anyio
async def test_html_body_when_received_is_rejected_without_echoing_body() -> None:
    transport = FakeTransport((TransportResponse(200, b"<html>raw-secret</html>", None, "text/html"),))
    client = ProviderHttpClient("https://api.typecast.ai", transport=transport)
    with pytest.raises(ProviderError) as caught:
        await client.get("/voices")
    assert caught.value.code == "UNEXPECTED_CONTENT"
    assert "raw-secret" not in str(caught.value)


@pytest.mark.parametrize("content_type", ["application/json", "application/octet-stream", None])
@pytest.mark.anyio
async def test_html_signature_when_mime_is_misleading_or_missing_is_rejected(content_type: str | None) -> None:
    transport = FakeTransport((TransportResponse(200, b" \r\n<!DOCTYPE html><title>bad</title>", None, content_type),))
    client = ProviderHttpClient("https://api.typecast.ai", transport=transport)
    with pytest.raises(ProviderError) as caught:
        await client.get("/voices")
    assert caught.value.code == "UNEXPECTED_CONTENT"


@pytest.mark.anyio
async def test_valid_binary_when_mime_is_octet_stream_is_not_rejected() -> None:
    body = b"RIFF\x00\x00\x00\x00WAVE"
    client = ProviderHttpClient("https://api.typecast.ai", transport=FakeTransport((TransportResponse(200, body, None, "application/octet-stream"),)))
    assert await client.get("/audio") == body


@pytest.mark.parametrize(("status", "code"), [(401, "AUTHENTICATION_FAILED"), (402, "QUOTA_EXCEEDED"), (429, "RATE_LIMITED")])
@pytest.mark.anyio
async def test_error_status_with_location_when_received_maps_status_without_redirect(status: int, code: str) -> None:
    response = TransportResponse(status, b"error", "/should-not-follow", "application/json")
    client = ProviderHttpClient("https://api.typecast.ai", transport=FakeTransport((response,)))
    with pytest.raises(ProviderError) as caught:
        await client.get("/voices")
    assert caught.value.code == code


@pytest.mark.anyio
async def test_success_with_location_when_received_returns_body_without_redirect() -> None:
    response = TransportResponse(200, b"ok", "/should-not-follow", "application/json")
    client = ProviderHttpClient("https://api.typecast.ai", transport=FakeTransport((response,)))
    assert await client.get("/voices") == b"ok"


def test_default_http_factory_when_inspected_has_mandatory_safety_tuning() -> None:
    config = http_boundary.DEFAULT_HTTP_CONFIG
    assert (config.connect_timeout, config.read_timeout, config.write_timeout, config.pool_timeout) == (5.0, 30.0, 10.0, 10.0)
    assert (config.max_connections, config.max_keepalive_connections, config.keepalive_expiry) == (200, 40, 30.0)
    assert config.retries == 3
    assert config.http2 is True
    assert (socket.IPPROTO_TCP, socket.TCP_NODELAY, 1) in config.socket_options


@pytest.mark.anyio
async def test_redirect_loop_when_hop_limit_is_reached_is_rejected() -> None:
    responses = tuple(TransportResponse(302, b"", "/again", None) for _ in range(4))
    client = ProviderHttpClient("https://api.typecast.ai", transport=FakeTransport(responses), max_redirects=3)
    with pytest.raises(ProviderError) as caught:
        await client.get("/start")
    assert caught.value.code == "TOO_MANY_REDIRECTS"


class StreamingHandler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.end_headers()
        for _ in range(16):
            self.wfile.write(b"<html>unsafe-body</html>")
            self.wfile.flush()

    def log_message(self, format: str, *args: str | int | float) -> None:
        return


@pytest.mark.anyio
async def test_real_streaming_html_body_when_cap_crossed_stops_before_buffering() -> None:
    server = ThreadingHTTPServer(("127.0.0.1", 0), StreamingHandler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    origin = f"http://127.0.0.1:{server.server_port}"
    try:
        client = ProviderHttpClient(origin, allowed_origins=frozenset({origin}), response_cap=32)
        with pytest.raises(ProviderError) as caught:
            await client.get("/stream")
        assert caught.value.code == "RESPONSE_TOO_LARGE"
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=2)
