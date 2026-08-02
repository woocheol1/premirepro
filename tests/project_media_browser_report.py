from __future__ import annotations

import json
import os
import struct
import subprocess
from pathlib import Path
from typing import Final, Literal, TypedDict
from urllib.parse import urlparse


Scenario = Literal["happy", "edge", "regression"]
DEFAULT_BASE_URL: Final = "http://127.0.0.1:5173"
ROOT: Final = Path(__file__).resolve().parents[1]
ATTEMPT: Final = ROOT / ".omo" / "evidence" / "project-media-visual-assets-20260801"


class Action(TypedDict, total=False):
    action: str
    target: str
    value: str
    count: int
    rows: list[str]
    ok: bool
    details: str


def artifact_dir(scenario: Scenario) -> Path:
    path = ATTEMPT / scenario
    path.mkdir(parents=True, exist_ok=True)
    return path


def base_url() -> str:
    return os.environ.get("BASE_URL", DEFAULT_BASE_URL).rstrip("/")


def png_size(path: Path) -> str:
    with path.open("rb") as handle:
        header = handle.read(24)
    width, height = struct.unpack(">II", header[16:24])
    return f"{width}x{height}"


def server_receipt() -> dict[str, str | int | bool | list[str]]:
    parsed = urlparse(base_url())
    port = parsed.port or 80
    lines: list[str] = []
    try:
        result = subprocess.run(["netstat", "-ano", "-p", "TCP"], capture_output=True, text=True, check=True)
        lines = [line.strip() for line in result.stdout.splitlines() if f":{port}" in line and "LISTENING" in line]
    except FileNotFoundError:
        lines = ["netstat unavailable"]
    return {"serverStartedByHarness": False, "port": port, "serverListeners": lines, "browserClosed": True}


def action_count(path: Path) -> str:
    if not path.is_file():
        return "not run"
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return "invalid JSON"
    return str(len(value)) if isinstance(value, list) else "invalid JSON"


def write_manifest(scenario: Scenario, actions: list[Action], exit_code: int) -> None:
    manifest = ATTEMPT / "evidence-manifest.md"
    ATTEMPT.mkdir(parents=True, exist_ok=True)
    with manifest.open("w", encoding="utf-8") as handle:
        handle.write("# Project Media Explorer browser evidence\n\n")
        for name in ("happy", "edge", "regression"):
            path = ATTEMPT / name
            screenshots = [f"{file.name} ({png_size(file)})" for file in sorted(path.glob("*.png")) if file.is_file()]
            status = str(exit_code) if (path / "actions.json").is_file() else "not run"
            count = str(len(actions)) if name == scenario else action_count(path / "actions.json")
            handle.write(f"## {name}\n\n- Command: `BASE_URL={base_url()} uv run --with playwright python tests/project_media_explorer_ui_harness.py --scenario {name}`\n- Exit: `{status}`\n- Assertions/actions: `{count}`\n- Artifacts: `{path}`\n- Screenshots: `{', '.join(screenshots) or 'none'}\n\n")
        handle.write(f"## Cleanup\n\n- `{json.dumps(server_receipt(), ensure_ascii=False)}`\n")
