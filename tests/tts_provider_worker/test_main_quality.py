from __future__ import annotations

import ast
from pathlib import Path

import pytest


MAIN = Path(__file__).parents[2] / "client" / "tts-provider-worker" / "main.py"


def test_worker_entrypoint_when_audited_uses_typed_anyio_boundary() -> None:
    # Given: the production worker entrypoint source.
    source = MAIN.read_text(encoding="utf-8")
    tree = ast.parse(source)

    # When: imports and public return annotations are inspected.
    imports = {
        alias.name
        for node in ast.walk(tree)
        if isinstance(node, ast.Import)
        for alias in node.names
    }
    dispatch = next(
        node
        for node in tree.body
        if isinstance(node, ast.AsyncFunctionDef) and node.name == "dispatch"
    )

    # Then: the async boundary is backend-neutral and dispatch has a named result.
    assert "asyncio" not in imports
    assert "anyio" in imports
    assert isinstance(dispatch.returns, ast.Name)
    assert dispatch.returns.id == "WorkerResult"


def test_worker_entrypoint_when_audited_has_no_untyped_json_annotation() -> None:
    # Given: the production worker entrypoint AST.
    tree = ast.parse(MAIN.read_text(encoding="utf-8"))

    # When: all annotations are inspected.
    object_annotations = [
        node
        for node in ast.walk(tree)
        if isinstance(node, ast.Name) and node.id == "object"
    ]

    # Then: no object escape hatch remains at the JSON boundary.
    assert object_annotations == []


@pytest.mark.parametrize("option", ["stability", "similarity_boost"])
def test_elevenlabs_generation_when_zero_option_is_valid_preserves_zero(option: str) -> None:
    # Given: the ElevenLabs generation dispatch call.
    tree = ast.parse(MAIN.read_text(encoding="utf-8"))
    generate_call = next(
        node
        for node in ast.walk(tree)
        if isinstance(node, ast.Call)
        and isinstance(node.func, ast.Attribute)
        and node.func.attr == "generate"
        and any(keyword.arg == "similarity_boost" for keyword in node.keywords)
    )

    # When: the selected numeric option expression is inspected.
    value = next(keyword.value for keyword in generate_call.keywords if keyword.arg == option)

    # Then: only None triggers a default; valid 0.0 is not treated as missing.
    assert isinstance(value, ast.IfExp)
    assert isinstance(value.test, ast.Compare)
    assert isinstance(value.test.ops[0], ast.IsNot)
    assert isinstance(value.test.comparators[0], ast.Constant)
    assert value.test.comparators[0].value is None
