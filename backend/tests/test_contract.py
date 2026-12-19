import json
import subprocess
import sys
from pathlib import Path

from app.contract import CONTRACT_PATH, openapi_json

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "export_openapi.py"


def test_committed_contract_matches_generated_schema():
    assert CONTRACT_PATH.exists(), "run: cd backend && uv run python scripts/export_openapi.py"
    assert CONTRACT_PATH.read_text(encoding="utf-8") == openapi_json(), (
        "contract/openapi.json is out of date, run: "
        "cd backend && uv run python scripts/export_openapi.py"
    )


def test_generated_contract_is_deterministic_sorted_and_valid_json():
    text = openapi_json()
    assert text == openapi_json()
    assert text.endswith("}\n")
    schema = json.loads(text)
    assert list(schema) == sorted(schema)
    assert {"/health", "/session", "/goals", "/goals/{goal_id}/roadmap"} <= set(schema["paths"])


def test_export_script_writes_the_schema_without_any_env(tmp_path):
    output = tmp_path / "openapi.json"
    env = {"PATH": "/usr/bin:/bin"}  # no DATABASE_URL, CORS_ORIGINS or SESSION_SECRET

    subprocess.run([sys.executable, str(SCRIPT), str(output)], check=True, env=env, cwd="/")

    assert output.read_text(encoding="utf-8") == openapi_json()
