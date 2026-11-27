"""Settings read from the environment (see .env.example)."""

import os

from dotenv import load_dotenv

load_dotenv()

DEFAULT_MODELS = {
    "gemini": {"llm": "gemini-3.6-flash", "embedding": "gemini-embedding-001"},
    "ollama": {"llm": "llama3.1:8b", "embedding": "qwen3-embedding:0.6b"},
}

LLM_PROVIDER = os.getenv("LLM_PROVIDER", "gemini").strip().lower()

if LLM_PROVIDER not in DEFAULT_MODELS:
    raise RuntimeError(
        f"LLM_PROVIDER must be one of {sorted(DEFAULT_MODELS)}, got '{LLM_PROVIDER}'"
    )

LLM_MODEL = os.getenv("LLM_MODEL") or DEFAULT_MODELS[LLM_PROVIDER]["llm"]
EMBEDDING_MODEL = (
    os.getenv("EMBEDDING_MODEL") or DEFAULT_MODELS[LLM_PROVIDER]["embedding"]
)

# Used when the main Gemini model is overloaded, slow or rate limited.
LLM_FALLBACK_MODEL = os.getenv("LLM_FALLBACK_MODEL") or "gemini-3.5-flash-lite"

# PDFs are only downloaded from this Supabase project's storage.
SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip().rstrip("/")

CHROMA_DIR = os.getenv("CHROMA_DIR", "chroma_data")

# The browser talks to the Next.js server, not to this API, so no origin
# needs CORS access unless you list one here (comma separated).
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]
