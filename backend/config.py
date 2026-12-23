"""Load the SIDEQUEST backend settings from the project-root .env file."""

import os
from pathlib import Path

from dotenv import load_dotenv


ENV_FILE = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(dotenv_path=ENV_FILE)

LLM_PROVIDER = os.getenv("LLM_PROVIDER", "").strip()
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "").strip()
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "").strip()

# Defaults preserve local development. Set explicit values on Railway.
CORS_ORIGINS = [
    origin.strip().rstrip("/")
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]
if not CORS_ORIGINS or "*" in CORS_ORIGINS:
    raise RuntimeError("CORS_ORIGINS must contain explicit frontend origins.")

# Zero disables a limit for local testing.
MISSION_REQUESTS_PER_MINUTE = int(os.getenv("MISSION_REQUESTS_PER_MINUTE", "0"))
MISSION_MAX_CONCURRENT = int(os.getenv("MISSION_MAX_CONCURRENT", "0"))
if min(MISSION_REQUESTS_PER_MINUTE, MISSION_MAX_CONCURRENT) < 0:
    raise RuntimeError("Mission limits must be non-negative integers.")

required_settings = {
    "LLM_PROVIDER": LLM_PROVIDER,
    "OLLAMA_BASE_URL": OLLAMA_BASE_URL,
    "OLLAMA_MODEL": OLLAMA_MODEL,
}
missing_settings = [name for name, value in required_settings.items() if not value]

if missing_settings:
    names = ", ".join(missing_settings)
    raise RuntimeError(f"Missing required settings: {names}. Check {ENV_FILE}.")
