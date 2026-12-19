"""Write contract/openapi.json (or the path given as the first argument).

Run from backend/: uv run python scripts/export_openapi.py
"""

import os
import sys
from pathlib import Path

# Building the schema needs no real settings; these values are never used.
os.environ.setdefault("DATABASE_URL", "postgresql+asyncpg://unused:unused@localhost/unused")
os.environ.setdefault("CORS_ORIGINS", "http://localhost")
os.environ.setdefault("SESSION_SECRET", "unused-secret-for-schema-export")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.contract import CONTRACT_PATH, openapi_json  # noqa: E402

output = Path(sys.argv[1]) if len(sys.argv) > 1 else CONTRACT_PATH
output.parent.mkdir(exist_ok=True)
output.write_text(openapi_json(), encoding="utf-8")
print(f"wrote {output}")
