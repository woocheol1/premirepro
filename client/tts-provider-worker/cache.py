from __future__ import annotations

import hashlib
import os
import time
import uuid
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path
from collections.abc import Generator

from .errors import ProviderError


@dataclass(frozen=True, slots=True)
class AtomicCache:
    root: Path
    max_item_bytes: int = 2 * 1024 * 1024
    ttl_seconds: int = 3600

    def _path(self, key: str) -> Path:
        digest = hashlib.sha256(key.encode("utf-8")).hexdigest()
        return self.root / f"{digest}.cache"

    def get(self, key: str, *, now: float | None = None) -> bytes | None:
        path = self._path(key)
        if not path.is_file():
            return None
        current = time.time() if now is None else now
        if current - path.stat().st_mtime > self.ttl_seconds:
            path.unlink(missing_ok=True)
            return None
        data = path.read_bytes()
        if len(data) > self.max_item_bytes:
            path.unlink(missing_ok=True)
            return None
        return data

    def put(self, key: str, data: bytes) -> Path:
        if len(data) > self.max_item_bytes:
            raise ProviderError("CACHE_ITEM_TOO_LARGE", "Cache item exceeded the size limit.")
        self.root.mkdir(parents=True, exist_ok=True)
        final = self._path(key)
        temporary = final.with_suffix(f".{os.getpid()}.{uuid.uuid4().hex}.tmp")
        try:
            with temporary.open("xb") as stream:
                _ = stream.write(data)
                stream.flush()
                os.fsync(stream.fileno())
            with _exclusive_lock(final.with_suffix(".lock")):
                _replace_with_retry(temporary, final)
        finally:
            temporary.unlink(missing_ok=True)
        return final


@dataclass(frozen=True, slots=True)
class AtomicOutput:
    root: Path
    max_bytes: int

    def publish(self, file_name: str, data: bytes) -> Path:
        if Path(file_name).name != file_name or len(data) > self.max_bytes:
            raise ProviderError("UNSAFE_OUTPUT", "Managed output is invalid.")
        self.root.mkdir(parents=True, exist_ok=True)
        final = self.root / file_name
        temporary = final.with_suffix(f".{os.getpid()}.{uuid.uuid4().hex}.tmp")
        try:
            with temporary.open("xb") as stream:
                _ = stream.write(data)
                stream.flush()
                os.fsync(stream.fileno())
            _ = temporary.replace(final)
        finally:
            temporary.unlink(missing_ok=True)
        return final


@contextmanager
def _exclusive_lock(path: Path) -> Generator[None, None, None]:
    deadline = time.monotonic() + 10.0
    acquired = False
    while not acquired:
        try:
            descriptor = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
            os.close(descriptor)
            acquired = True
        except (FileExistsError, PermissionError):
            try:
                stale = time.time() - path.stat().st_mtime > 30.0
                if stale:
                    path.unlink(missing_ok=True)
            except FileNotFoundError:
                continue
            if time.monotonic() >= deadline:
                raise ProviderError("CACHE_BUSY", "Cache publication timed out.", retryable=True) from None
            time.sleep(0.005)
    try:
        yield
    finally:
        _unlink_with_retry(path)


def _replace_with_retry(source: Path, target: Path) -> None:
    deadline = time.monotonic() + 2.0
    while True:
        try:
            _ = source.replace(target)
            return
        except PermissionError:
            if time.monotonic() >= deadline:
                raise ProviderError("CACHE_BUSY", "Cache publication failed.", retryable=True) from None
            time.sleep(0.005)


def _unlink_with_retry(path: Path) -> None:
    deadline = time.monotonic() + 2.0
    while True:
        try:
            path.unlink(missing_ok=True)
            return
        except PermissionError:
            if time.monotonic() >= deadline:
                raise ProviderError("CACHE_BUSY", "Cache lock cleanup failed.", retryable=True) from None
            time.sleep(0.005)
