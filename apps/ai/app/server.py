import secrets
from uuid import UUID

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from .config import INTERNAL_API_KEY
from .db import connect
from .embeddings import get_model
from .rag import answer_question

if not INTERNAL_API_KEY or len(INTERNAL_API_KEY) < 16:
    raise RuntimeError("INTERNAL_API_KEY is missing or too short in .env")

get_model()  # load the embedding model once, at startup

app = FastAPI(title="DocChat AI service")


class ChatRequest(BaseModel):
    workspace_id: UUID
    question: str = Field(min_length=1, max_length=1000)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/chat")
def chat(body: ChatRequest, x_internal_key: str = Header(default="")):
    if not secrets.compare_digest(x_internal_key.encode(), INTERNAL_API_KEY.encode()):
        raise HTTPException(status_code=401, detail="Unauthorized")

    conn = connect()
    try:
        return answer_question(conn, str(body.workspace_id), body.question.strip())
    finally:
        conn.close()