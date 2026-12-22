import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[3]
load_dotenv(ROOT / ".env")

DATABASE_URL = os.environ.get("DATABASE_URL")
if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is missing in .env")
GROQ_API_KEY = os.environ.get("GROQ_API_KEY")
GROQ_MODEL = os.environ.get("GROQ_MODEL", "openai/gpt-oss-120b")
INTERNAL_API_KEY = os.environ.get("INTERNAL_API_KEY")
UPLOAD_ROOT = (ROOT / "apps" / "api" / "uploads").resolve()
MODEL_CACHE = (ROOT / "apps" / "ai" / ".model_cache").resolve()
os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
EMBED_MODEL = "BAAI/bge-small-en-v1.5"
EMBED_DIM = 384

CHUNK_SIZE = 800
CHUNK_OVERLAP = 150

POLL_SECONDS = 3