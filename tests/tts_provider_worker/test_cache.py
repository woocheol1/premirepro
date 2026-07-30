from __future__ import annotations

import importlib
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

AtomicCache = importlib.import_module("client.tts-provider-worker.cache").AtomicCache
AtomicOutput = importlib.import_module("client.tts-provider-worker.cache").AtomicOutput


def test_cache_when_entry_is_fresh_round_trips_without_key_in_file(tmp_path: Path) -> None:
    secret_key = "secret-cache-key"
    cache = AtomicCache(tmp_path)
    cache.put(secret_key, b"catalog")
    assert cache.get(secret_key) == b"catalog"
    assert secret_key not in " ".join(path.name for path in tmp_path.iterdir())


def test_cache_when_entry_is_stale_removes_it(tmp_path: Path) -> None:
    cache = AtomicCache(tmp_path, ttl_seconds=10)
    path = cache.put("catalog", b"old")
    assert cache.get("catalog", now=path.stat().st_mtime + 11) is None
    assert not path.exists()


def test_cache_when_same_key_is_written_concurrently_is_atomic_and_cleans_temps(tmp_path: Path) -> None:
    cache = AtomicCache(tmp_path)
    payloads = tuple(f"value-{index}".encode() for index in range(12))
    with ThreadPoolExecutor(max_workers=6) as executor:
        list(executor.map(lambda data: cache.put("same-key", data), payloads))
    assert cache.get("same-key") in payloads
    assert not tuple(tmp_path.glob("*.tmp"))


def test_managed_output_when_published_is_atomic_and_confined_to_root(tmp_path: Path) -> None:
    output = AtomicOutput(tmp_path, max_bytes=16)
    final = output.publish("voice.wav", b"RIFFdata")
    assert final == tmp_path / "voice.wav"
    assert final.read_bytes() == b"RIFFdata"
    assert not tuple(tmp_path.glob("*.tmp"))


def test_cache_when_two_instances_write_same_key_concurrently_is_atomic(tmp_path: Path) -> None:
    caches = (AtomicCache(tmp_path), AtomicCache(tmp_path))
    payloads = tuple(f"instance-{index}".encode() for index in range(100))
    with ThreadPoolExecutor(max_workers=12) as executor:
        list(executor.map(lambda item: caches[item[0] % 2].put("shared", item[1]), enumerate(payloads)))
    assert caches[0].get("shared") in payloads
    assert not tuple(tmp_path.glob("*.tmp"))
    assert not tuple(tmp_path.glob("*.lock"))


def test_cache_when_subprocesses_write_same_root_and_key_completes_without_partial_files(tmp_path: Path) -> None:
    root = Path(__file__).parents[2]
    code = (
        "import importlib,sys; from pathlib import Path; "
        "Cache=importlib.import_module('client.tts-provider-worker.cache').AtomicCache; "
        "cache=Cache(Path(sys.argv[1])); payload=sys.argv[2].encode(); "
        "[cache.put('shared-process-key', payload) for _ in range(40)]"
    )
    env = os.environ.copy()
    env["PYTHONPATH"] = str(root)
    processes = tuple(
        subprocess.Popen([sys.executable, "-c", code, str(tmp_path), f"process-{index}"], env=env)
        for index in range(4)
    )
    return_codes = tuple(process.wait(timeout=20) for process in processes)
    assert return_codes == (0, 0, 0, 0)
    assert AtomicCache(tmp_path).get("shared-process-key") in tuple(f"process-{index}".encode() for index in range(4))
    assert not tuple(tmp_path.glob("*.tmp"))
    assert not tuple(tmp_path.glob("*.lock"))
