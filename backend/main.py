"""HTTP API for the research paper assistant."""

import logging

from fastapi import BackgroundTasks, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

import config
import limits
import rag

log = logging.getLogger("uvicorn.error")

app = FastAPI(title="AI Research Paper Assistant")

if config.ALLOWED_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=config.ALLOWED_ORIGINS,
        allow_methods=["GET", "POST"],
        allow_headers=["*"],
    )

DOCUMENT_ID = r"^[0-9a-f]{32}$"
NOT_FOUND = "This document is no longer available. Please upload it again."


class IngestRequest(BaseModel):
    pdf_url: str


class ChatRequest(BaseModel):
    document_id: str = Field(pattern=DOCUMENT_ID)
    question: str = Field(min_length=1, max_length=4000)


# The endpoints are plain functions on purpose: FastAPI runs them in a thread
# pool, so slow model calls do not block other requests.


@app.post("/ingest", status_code=202)
def ingest_pdf(data: IngestRequest, background_tasks: BackgroundTasks):
    try:
        rag.check_pdf_url(data.pdf_url)
        limits.consume("uploads")
    except rag.IngestError as error:
        raise HTTPException(400, str(error)) from error
    except limits.LimitReached as error:
        raise HTTPException(429, str(error)) from error

    document_id = rag.create_document()
    background_tasks.add_task(rag.ingest, document_id, data.pdf_url)

    return {"document_id": document_id, "status": "processing"}


@app.get("/documents/{document_id}")
def document_status(document_id: str):
    try:
        return rag.get_status(document_id)
    except rag.DocumentNotFound as error:
        raise HTTPException(404, NOT_FOUND) from error


@app.post("/chat")
def chat(data: ChatRequest):
    try:
        return {"answer": rag.answer_question(data.document_id, data.question)}
    except rag.DocumentNotFound as error:
        raise HTTPException(404, NOT_FOUND) from error
    except limits.LimitReached as error:
        raise HTTPException(429, str(error)) from error
    except Exception as error:
        log.exception("Chat failed for document %s", data.document_id)
        raise HTTPException(
            502, "The AI model could not answer right now. Please try again."
        ) from error


@app.get("/")
def read_root():
    return {"status": "ok", "provider": config.LLM_PROVIDER}
