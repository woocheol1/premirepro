from __future__ import annotations

import json
import importlib
import os
import subprocess
import sys
from pathlib import Path

import pytest
from pydantic import ValidationError

contracts = importlib.import_module("client.tts-provider-worker.contracts")
WorkerRequest = contracts.WorkerRequest


WORKER = Path(__file__).parents[2] / "client" / "tts-provider-worker" / "main.py"


def run_worker(payload: str, env: dict[str, str] | None = None) -> subprocess.CompletedProcess[str]:
    # Given: a worker request on stdin.
    child_env = os.environ.copy()
    child_env.update(env or {})
    # When: the real CLI process handles it.
    return subprocess.run(
        [sys.executable, str(WORKER)], input=payload, text=True, capture_output=True,
        env=child_env, timeout=5, check=False,
    )


def test_status_when_keys_are_in_environment_reports_presence_without_secret() -> None:
    secret = "sentinel-never-leak-4f82"
    result = run_worker(
        '{"version":1,"command":"status"}',
        {"TYPECAST_API_KEY": secret, "ELEVENLABS_API_KEY": ""},
    )
    envelope = json.loads(result.stdout)
    assert envelope == {"version": 1, "ok": True, "result": {"typecast_key_present": True, "elevenlabs_key_present": False}}
    assert result.stderr == ""
    assert secret not in result.stdout


@pytest.mark.parametrize("payload", ["not-json", '{"version":1,"command":"unknown"}'])
def test_invalid_request_when_boundary_rejects_it_returns_one_sanitized_envelope(payload: str) -> None:
    result = run_worker(payload)
    lines = result.stdout.splitlines()
    assert len(lines) == 1
    assert json.loads(lines[0])["error"]["code"] == "INVALID_REQUEST"
    assert result.stderr == ""


def test_catalog_when_provider_key_is_missing_returns_scoped_error() -> None:
    result = run_worker('{"version":1,"command":"catalog","provider":"typecast"}', {"TYPECAST_API_KEY": ""})
    error = json.loads(result.stdout)["error"]
    assert error == {"code": "API_KEY_MISSING", "message": "Provider credential is not configured.", "provider": "typecast", "retryable": False}


def test_arbitrary_output_path_when_request_is_parsed_is_rejected() -> None:
    with pytest.raises(ValidationError):
        WorkerRequest.model_validate_json('{"version":1,"command":"generate","provider":"typecast","output_path":"C:/Windows/out.wav"}')


@pytest.mark.parametrize("field,value", [("speed", 0.1), ("pitch", 13), ("text", "x" * 10001)])
def test_out_of_range_option_when_request_is_parsed_is_rejected(field: str, value: float | int | str) -> None:
    payload = {"version": 1, "command": "generate", "provider": "typecast", field: value}
    with pytest.raises(ValidationError):
        WorkerRequest.model_validate(payload)


@pytest.mark.parametrize(
    "payload",
    [
        {"version": 1, "command": "generate", "provider": "typecast", "voice_id": "v", "text": ""},
        {"version": 1, "command": "generate", "provider": "typecast", "voice_id": "v", "text": "ok", "stability": 0.5},
        {"version": 1, "command": "generate", "provider": "elevenlabs", "voice_id": "v", "text": "ok", "pitch": 1},
        {"version": 1, "command": "generate", "provider": "elevenlabs", "voice_id": "v", "text": "ok", "speed": 1.3},
        {"version": 1, "command": "catalog", "provider": "typecast", "text": "not-allowed"},
        {"version": 1, "command": "status", "provider": "typecast"},
        {"version": 1, "command": "save_shared", "provider": "typecast", "voice_id": "v", "public_owner_id": "o", "new_name": "n"},
    ],
)
def test_command_provider_combination_when_fields_are_illegal_is_rejected(payload: dict[str, str | float | int]) -> None:
    with pytest.raises(ValidationError):
        WorkerRequest.model_validate(payload)


@pytest.mark.parametrize(
    "payload",
    [
        {"version": 1, "command": "generate", "provider": "typecast", "voice_id": "v", "text": "hello", "speed": 2.0, "pitch": -12, "split_max_chars": 500, "emotion_type": "preset"},
        {"version": 1, "command": "generate", "provider": "elevenlabs", "voice_id": "v", "text": "hello", "speed": 1.2, "stability": 0.5, "similarity": 0.7, "style": 0.1, "speaker_boost": True, "normalization": "on"},
        {"version": 1, "command": "preview", "provider": "typecast", "voice_id": "v"},
        {"version": 1, "command": "catalog", "provider": "elevenlabs"},
        {"version": 1, "command": "save_shared", "provider": "elevenlabs", "voice_id": "v", "public_owner_id": "o", "new_name": "Saved voice"},
    ],
)
def test_command_provider_combination_when_fields_are_valid_is_accepted(payload: dict[str, str | float | int | bool]) -> None:
    assert WorkerRequest.model_validate(payload).version == 1
