import logging
import secrets
from contextlib import asynccontextmanager
from uuid import UUID

from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from pydantic import BaseModel, Field

from . import ingest
from .config import INTERNAL_API_KEY
from .db import connect
from .embeddings import get_model
from .rag import answer_question

if not INTERNAL_API_KEY or len(INTERNAL_API_KEY) < 16:
    raise RuntimeError("INTERNAL_API_KEY is missing or too short in .env")

MAX_BYTES = 10 * 1024 * 1024


@asynccontextmanager
async def lifespan(app):
    logging.basicConfig(
        level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s"
    )
    for noisy in ("httpx", "httpcore", "huggingface_hub"):
        logging.getLogger(noisy).setLevel(logging.WARNING)
    get_model()
    ingest.fail_unfinished()
    yield


app = FastAPI(title="DocChat AI service", lifespan=lifespan)


def check_key(provided):
    if not secrets.compare_digest(provided.encode(), INTERNAL_API_KEY.encode()):
        raise HTTPException(status_code=401, detail="Unauthorized")


class ChatRequest(BaseModel):
    workspace_id: UUID
    question: str = Field(min_length=1, max_length=1000)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/chat")
def chat(body: ChatRequest, x_internal_key: str = Header(default="")):
    check_key(x_internal_key)
    conn = connect()
    try:
        return answer_question(conn, str(body.workspace_id), body.question.strip())
    finally:
        conn.close()


@app.post("/ingest", status_code=202)
async def ingest_document(
    document_id: UUID = Form(...),
    workspace_id: UUID = Form(...),
    file: UploadFile = File(...),
    x_internal_key: str = Header(default=""),
):
    check_key(x_internal_key)
    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="File too large")
    if not data.startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="Not a PDF")
    ingest.submit(document_id, workspace_id, data)
    return {"status": "accepted"}