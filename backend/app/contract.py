import json
from pathlib import Path

from app.main import create_app

# The contract between backend and frontend: the frontend generates its API client from it.
CONTRACT_PATH = Path(__file__).resolve().parents[2] / "contract" / "openapi.json"


def openapi_json() -> str:
    # Sorted keys and a fixed indent keep the file stable, so a diff means a real API change.
    return json.dumps(create_app().openapi(), indent=2, sort_keys=True, ensure_ascii=False) + "\n"
