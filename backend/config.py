"""Load the SIDEQUEST backend settings from the project-root .env file."""

import os
from pathlib import Path

from dotenv import load_dotenv


ENV_FILE = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(dotenv_path=ENV_FILE)

LLM_PROVIDER = os.getenv("LLM_PROVIDER", "").strip()
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "").strip()
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "").strip()

required_settings = {
    "LLM_PROVIDER": LLM_PROVIDER,
    "OLLAMA_BASE_URL": OLLAMA_BASE_URL,
    "OLLAMA_MODEL": OLLAMA_MODEL,
}
missing_settings = [name for name, value in required_settings.items() if not value]

if missing_settings:
    names = ", ".join(missing_settings)
    raise RuntimeError(f"Missing required settings: {names}. Check {ENV_FILE}.")
