"""PDF ingestion and question answering."""

import logging
import os
import tempfile
import threading
import time
import uuid
from functools import lru_cache
from urllib.parse import urlparse

import chromadb
import pymupdf
import requests
from chromadb.config import Settings
from langchain_chroma import Chroma
from langchain_core.documents import Document
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import PromptTemplate
from langchain_text_splitters import RecursiveCharacterTextSplitter

import config
import limits

log = logging.getLogger("uvicorn.error")

CHUNK_SIZE = 800
CHUNK_OVERLAP = 200
TOP_K = 10
# Chunks embedded and stored per request, so memory use does not grow with the PDF.
EMBED_BATCH_SIZE = 50
RATE_LIMIT_WAITS = (5, 15, 30, 60, 60, 60)

PROMPT = PromptTemplate.from_template(
    """You are PaperTrail, an AI research assistant.

Your task is to answer the user's question strictly using ONLY the information provided in the context below.

Guidelines:
- Do NOT use your own knowledge.
- Do NOT make assumptions.
- If the answer is not clearly present in the context, say:
"The answer is not available in the provided document."
- Do NOT fabricate or hallucinate any information.
- Be concise and accurate.
- Quote relevant facts from the context when possible.

Context:
{context}

Question:
{question}

Answer:"""
)


class IngestError(Exception):
    """A problem with the PDF that is safe to show to the user."""


class DocumentNotFound(Exception):
    pass


@lru_cache(maxsize=1)
def get_embeddings():
    if config.LLM_PROVIDER == "gemini":
        from langchain_google_genai import GoogleGenerativeAIEmbeddings

        return GoogleGenerativeAIEmbeddings(model=config.EMBEDDING_MODEL)

    from langchain_ollama import OllamaEmbeddings

    return OllamaEmbeddings(model=config.EMBEDDING_MODEL)


@lru_cache(maxsize=1)
def get_llm():
    if config.LLM_PROVIDER == "gemini":
        from langchain_google_genai import ChatGoogleGenerativeAI

        model, backup = (
            ChatGoogleGenerativeAI(model=name, timeout=20, max_retries=1)
            for name in (config.LLM_MODEL, config.LLM_FALLBACK_MODEL)
        )
        return model.with_fallbacks([backup])

    from langchain_ollama import ChatOllama

    return ChatOllama(model=config.LLM_MODEL, num_ctx=8192)


@lru_cache(maxsize=1)
def get_client():
    return chromadb.PersistentClient(
        path=config.CHROMA_DIR,
        settings=Settings(anonymized_telemetry=False),
    )


# Progress of documents ingested since this process started.
_jobs: dict[str, dict] = {}
_jobs_lock = threading.Lock()


def _set_job(document_id: str, **fields) -> None:
    with _jobs_lock:
        _jobs.setdefault(document_id, {}).update(fields)


def _collection_name(document_id: str) -> str:
    return f"doc_{document_id}"


def _vector_store(document_id: str) -> Chroma:
    return Chroma(
        collection_name=_collection_name(document_id),
        embedding_function=get_embeddings(),
        client=get_client(),
    )


def check_pdf_url(pdf_url: str) -> None:
    """Refuse anything that is not a file in our own Supabase storage."""
    if not config.SUPABASE_URL:
        raise IngestError("The backend is missing the SUPABASE_URL setting.")

    allowed = urlparse(config.SUPABASE_URL)
    url = urlparse(pdf_url)

    if (
        url.scheme != allowed.scheme
        or url.netloc != allowed.netloc
        or not url.path.startswith("/storage/v1/object/")
        or ".." in url.path
    ):
        raise IngestError("The PDF link does not point to this app's storage.")


def create_document() -> str:
    document_id = uuid.uuid4().hex
    _set_job(document_id, status="processing", pages_done=0, total_pages=0)
    return document_id


def get_status(document_id: str) -> dict:
    with _jobs_lock:
        job = _jobs.get(document_id)
        if job:
            return {"document_id": document_id, **job}

    # Not in memory: it may have been indexed before the last restart.
    try:
        metadata = get_client().get_collection(_collection_name(document_id)).metadata
    except Exception as error:
        raise DocumentNotFound(document_id) from error

    if (
        not metadata
        or not metadata.get("ready")
        or metadata.get("embedding_model") != config.EMBEDDING_MODEL
    ):
        raise DocumentNotFound(document_id)

    return {
        "document_id": document_id,
        "status": "ready",
        "pages_done": metadata["total_pages"],
        "total_pages": metadata["total_pages"],
    }


def ingest(document_id: str, pdf_url: str) -> None:
    """Download, split and index one PDF. Records the outcome in the job table."""
    temp_path = None

    try:
        temp_path = _download(pdf_url)
        total_pages = _index(document_id, temp_path, pdf_url)
        _set_job(document_id, status="ready", pages_done=total_pages)
    except IngestError as error:
        _fail(document_id, str(error))
    except Exception:
        log.exception("Ingestion failed for document %s", document_id)
        _fail(
            document_id,
            "Could not process the PDF. Check the backend logs for details.",
        )
    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)


def _fail(document_id: str, message: str) -> None:
    try:
        get_client().delete_collection(_collection_name(document_id))
    except Exception:
        pass  # Nothing was stored yet.

    _set_job(document_id, status="failed", error=message)


def _download(pdf_url: str) -> str:
    """Stream the PDF to a temporary file, whatever its size."""
    handle, path = tempfile.mkstemp(suffix=".pdf")

    try:
        with os.fdopen(handle, "wb") as file, requests.get(
            pdf_url, stream=True, timeout=(10, 120), allow_redirects=False
        ) as response:
            if response.status_code != 200:
                raise IngestError(
                    f"Could not download the PDF (HTTP {response.status_code})."
                )

            for chunk in response.iter_content(1024 * 1024):
                file.write(chunk)
    except requests.RequestException as error:
        os.remove(path)
        raise IngestError("Could not download the PDF from storage.") from error
    except BaseException:
        os.remove(path)
        raise

    return path


def _index(document_id: str, path: str, source: str) -> int:
    try:
        pdf = pymupdf.open(path, filetype="pdf")
    except Exception as error:
        raise IngestError("This file is not a readable PDF.") from error

    # The file must be closed before it can be deleted on Windows.
    with pdf:
        if pdf.needs_pass:
            raise IngestError("This PDF is password protected.")

        total_pages = len(pdf)
        _set_job(document_id, total_pages=total_pages)

        try:
            limits.consume("pages", total_pages)
        except limits.LimitReached as error:
            raise IngestError(str(error)) from error

        splitter = RecursiveCharacterTextSplitter(
            chunk_size=CHUNK_SIZE, chunk_overlap=CHUNK_OVERLAP
        )
        # Chroma rejects metadata values that are None.
        file_metadata = {
            key: pdf.metadata[key]
            for key in ("author", "title")
            if pdf.metadata and pdf.metadata.get(key)
        }

        store = _vector_store(document_id)
        pending: list[Document] = []
        stored = 0

        for number, page in enumerate(pdf, start=1):
            text = page.get_text()

            if text.strip():
                document = Document(
                    page_content=text,
                    metadata={
                        "page": number,
                        "total_pages": total_pages,
                        "source": source,
                        **file_metadata,
                    },
                )
                pending.extend(splitter.split_documents([document]))

            while len(pending) >= EMBED_BATCH_SIZE:
                stored += _store(store, pending[:EMBED_BATCH_SIZE], stored)
                del pending[:EMBED_BATCH_SIZE]

            _set_job(document_id, pages_done=number)

        if pending:
            stored += _store(store, pending, stored)

    if not stored:
        raise IngestError(
            "No text found in this PDF. Scanned or image-only PDFs are not "
            "supported yet."
        )

    get_client().get_collection(_collection_name(document_id)).modify(
        metadata={
            "ready": True,
            "total_pages": total_pages,
            "embedding_model": config.EMBEDDING_MODEL,
        }
    )

    return total_pages


def _is_rate_limit(error: Exception) -> bool:
    message = str(error)
    return "429" in message or "RESOURCE_EXHAUSTED" in message


def _store(store: Chroma, chunks: list[Document], offset: int) -> int:
    # Fixed ids make a retried batch overwrite itself instead of duplicating.
    ids = [str(offset + index) for index in range(len(chunks))]

    for wait in RATE_LIMIT_WAITS:
        try:
            store.add_documents(chunks, ids=ids)
            return len(chunks)
        except Exception as error:
            if not _is_rate_limit(error):
                raise
            log.warning("Embedding rate limit hit, retrying in %s s", wait)
            time.sleep(wait)

    try:
        store.add_documents(chunks, ids=ids)
    except Exception as error:
        if _is_rate_limit(error):
            raise IngestError(
                "The embedding service's usage limit was reached. Try again later."
            ) from error
        raise

    return len(chunks)


def answer_question(document_id: str, question: str) -> str:
    if get_status(document_id)["status"] != "ready":
        raise DocumentNotFound(document_id)

    limits.consume("questions")

    retriever = _vector_store(document_id).as_retriever(
        search_type="similarity", search_kwargs={"k": TOP_K}
    )
    context = "\n".join(doc.page_content for doc in retriever.invoke(question))
    chain = PROMPT | get_llm() | StrOutputParser()

    return chain.invoke({"context": context, "question": question})
