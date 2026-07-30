from __future__ import annotations

import socket
from dataclasses import dataclass
from typing import Final, Protocol, final
from urllib.parse import urljoin, urlsplit

import httpx2

from .errors import ProviderError


ALLOWED_ORIGINS: Final = frozenset({"https://api.typecast.ai", "https://api.elevenlabs.io", "https://storage.googleapis.com"})
REDIRECT_STATUSES: Final = frozenset({301, 302, 303, 307, 308})


@dataclass(frozen=True, slots=True)
class HttpClientConfig:
    connect_timeout: float = 5.0
    read_timeout: float = 30.0
    write_timeout: float = 10.0
    pool_timeout: float = 10.0
    max_connections: int = 200
    max_keepalive_connections: int = 40
    keepalive_expiry: float = 30.0
    retries: int = 3
    http2: bool = True
    socket_options: tuple[tuple[int, int, int], ...] = ((socket.IPPROTO_TCP, socket.TCP_NODELAY, 1),)


DEFAULT_HTTP_CONFIG: Final = HttpClientConfig()


@dataclass(frozen=True, slots=True)
class TransportResponse:
    status_code: int
    content: bytes
    location: str | None
    content_type: str | None


class Transport(Protocol):
    async def request(self, method: str, url: str, response_cap: int, headers: tuple[tuple[str, str], ...] = (), content: bytes | None = None) -> TransportResponse: ...


@final
class Httpx2Transport:
    def __init__(self, config: HttpClientConfig = DEFAULT_HTTP_CONFIG) -> None:
        self._config: HttpClientConfig = config

    async def request(self, method: str, url: str, response_cap: int, headers: tuple[tuple[str, str], ...] = (), content: bytes | None = None) -> TransportResponse:
        config = self._config
        timeout = httpx2.Timeout(connect=config.connect_timeout, read=config.read_timeout, write=config.write_timeout, pool=config.pool_timeout)
        limits = httpx2.Limits(max_connections=config.max_connections, max_keepalive_connections=config.max_keepalive_connections, keepalive_expiry=config.keepalive_expiry)
        transport = httpx2.AsyncHTTPTransport(retries=config.retries, http2=config.http2, limits=limits, socket_options=config.socket_options)
        async with httpx2.AsyncClient(timeout=timeout, limits=limits, transport=transport, http2=config.http2, follow_redirects=False) as client:
            async with client.stream(method, url, headers=headers, content=content) as response:
                chunks = bytearray()
                async for chunk in response.aiter_bytes():
                    if len(chunks) + len(chunk) > response_cap:
                        raise ProviderError("RESPONSE_TOO_LARGE", "Provider response exceeded the size limit.")
                    chunks.extend(chunk)
                location: str | None = response.headers["location"] if "location" in response.headers else None
                content_type: str | None = response.headers["content-type"] if "content-type" in response.headers else None
                return TransportResponse(response.status_code, bytes(chunks), location, content_type)


@final
class ProviderHttpClient:
    def __init__(self, origin: str, *, transport: Transport | None = None, response_cap: int = 2 * 1024 * 1024, max_redirects: int = 3, allowed_origins: frozenset[str] = ALLOWED_ORIGINS) -> None:
        if origin not in allowed_origins:
            raise ProviderError("UNSAFE_HOST", "Provider host is not allowed.")
        self._origin: str = origin
        self._transport: Transport = transport or Httpx2Transport()
        self._response_cap: int = response_cap
        self._max_redirects: int = max_redirects

    async def get(self, path: str) -> bytes:
        return (await self.request("GET", path)).content

    async def request(self, method: str, path: str, *, headers: tuple[tuple[str, str], ...] = (), content: bytes | None = None) -> TransportResponse:
        if not path.startswith("/") or path.startswith("//"):
            raise ProviderError("UNSAFE_HOST", "Provider path is not allowed.")
        normalized_method = method.upper()
        if normalized_method not in {"GET", "POST"}:
            raise ProviderError("UNSAFE_METHOD", "Provider method is not allowed.")
        url = urljoin(self._origin, path)
        for hop in range(self._max_redirects + 1):
            try:
                response = await self._transport.request(normalized_method, url, self._response_cap, headers, content)
            except (httpx2.TimeoutException, TimeoutError) as error:
                raise ProviderError("PROVIDER_TIMEOUT", "Provider request timed out.", retryable=True) from error
            if response.status_code not in REDIRECT_STATUSES:
                if len(response.content) > self._response_cap:
                    raise ProviderError("RESPONSE_TOO_LARGE", "Provider response exceeded the size limit.")
                self._raise_for_status(response.status_code)
                sniff = response.content[:512].lstrip().lower()
                html_like = sniff.startswith((b"<!doctype html", b"<html", b"<head", b"<body"))
                if html_like or (response.content_type is not None and "text/html" in response.content_type.lower()):
                    raise ProviderError("UNEXPECTED_CONTENT", "Provider content type is not allowed.")
                return response
            if response.location is None:
                raise ProviderError("PROVIDER_REJECTED", "Provider redirect omitted its destination.")
            target = urljoin(url, response.location)
            parts = urlsplit(target)
            if f"{parts.scheme}://{parts.netloc}" != self._origin:
                raise ProviderError("UNSAFE_REDIRECT", "Provider redirect is not allowed.")
            if hop == self._max_redirects:
                raise ProviderError("TOO_MANY_REDIRECTS", "Provider redirect limit was reached.")
            if response.status_code in {301, 302, 303} and normalized_method == "POST":
                normalized_method = "GET"
                content = None
            url = target
        raise ProviderError("TOO_MANY_REDIRECTS", "Provider redirect limit was reached.")

    @staticmethod
    def _raise_for_status(status: int) -> None:
        if status in {401, 403}:
            raise ProviderError("AUTHENTICATION_FAILED", "Provider authentication failed.")
        if status == 402:
            raise ProviderError("QUOTA_EXCEEDED", "Provider quota is unavailable.")
        if status == 429:
            raise ProviderError("RATE_LIMITED", "Provider rate limit was reached.", retryable=True)
        if status >= 500:
            raise ProviderError("PROVIDER_UNAVAILABLE", "Provider is unavailable.", retryable=True)
        if status >= 400:
            raise ProviderError("PROVIDER_REJECTED", "Provider rejected the request.")
