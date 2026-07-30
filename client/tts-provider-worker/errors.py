from __future__ import annotations

from typing import ClassVar, final

try:
    from typing import override
except ImportError:
    from typing_extensions import override


@final
class ProviderError(Exception):
    """A sanitized typed error safe to cross the worker boundary."""

    __slots__: ClassVar[tuple[str, ...]] = ("code", "message", "provider", "retryable")

    def __init__(self, code: str, message: str, provider: str | None = None, retryable: bool = False) -> None:
        super().__init__(message)
        self.code: str = code
        self.message: str = message
        self.provider: str | None = provider
        self.retryable: bool = retryable

    @override
    def __str__(self) -> str:
        return self.message
