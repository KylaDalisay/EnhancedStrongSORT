
"""Centralized application settings.

Local development uses SQLite by default.
The DATABASE_URL environment variable can override this for deployment.
"""

import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BACKEND_DIR.parent / "frontend"

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    f"sqlite:///{BACKEND_DIR / 'data' / 'ets.db'}"
)

if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace(
        "postgres://",
        "postgresql://",
        1
    )

# Configurable missing-item threshold.
# The default is provisional, not an approved research threshold.
MISSING_SECONDS = int(os.getenv("MISSING_SECONDS", "60"))

DEFAULT_ZONES = [f"Row {i}" for i in range(1, 7)]
