"""End-to-end API tests with fake models and a local stand-in for Supabase storage.

No API keys or network access are needed.
"""

import functools
import sys
import tempfile
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pymupdf
import pytest
from fastapi.testclient import TestClient
from langchain_core.embeddings import DeterministicFakeEmbedding
from langchain_core.runnables import RunnableLambda

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import config  # noqa: E402
import limits  # noqa: E402
import main  # noqa: E402
import rag  # noqa: E402


def make_pdf(path: Path, pages: list[str], padding_mb: int = 0, password: str = ""):
    pdf = pymupdf.open()
    for text in pages:
        page = pdf.new_page()
        if text:
            page.insert_textbox(page.rect + (36, 36, -36, -36), text, fontsize=9)
    if padding_mb:
        import os

        pdf.embfile_add("padding.bin", os.urandom(padding_mb * 1024 * 1024))
    options = {}
    if password:
        options = {
            "encryption": pymupdf.PDF_ENCRYPT_AES_256,
            "user_pw": password,
            "owner_pw": password,
        }
    pdf.save(path, **options)
    pdf.close()


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@pytest.fixture(scope="module")
def storage(tmp_path_factory):
    root = tmp_path_factory.mktemp("storage")
    folder = root / "storage" / "v1" / "object" / "sign" / "pdfs"
    folder.mkdir(parents=True)
    handler = functools.partial(QuietHandler, directory=str(root))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"

    def url(name: str) -> str:
        return f"{base}/storage/v1/object/sign/pdfs/{name}"

    yield base, folder, url
    server.shutdown()


@pytest.fixture
def api(storage, tmp_path, monkeypatch):
    base, folder, url = storage
    monkeypatch.setattr(config, "SUPABASE_URL", base)
    monkeypatch.setattr(config, "CHROMA_DIR", str(tmp_path / "chroma"))
    monkeypatch.setattr(config, "BACKEND_API_KEY", "")
    monkeypatch.setattr(
        config, "DAILY_LIMITS", {"questions": 0, "uploads": 0, "pages": 0}
    )
    embeddings = DeterministicFakeEmbedding(size=64)
    monkeypatch.setattr(rag, "get_embeddings", lambda: embeddings)
    # The fake model echoes its prompt, so tests can see what was retrieved.
    monkeypatch.setattr(
        rag, "get_llm", lambda: RunnableLambda(lambda p: p.to_string())
    )
    temp_dir = tmp_path / "tmp"
    temp_dir.mkdir()
    monkeypatch.setattr(tempfile, "tempdir", str(temp_dir))
    rag.get_client.cache_clear()
    rag._jobs.clear()

    yield TestClient(main.app), folder, url

    assert list(temp_dir.iterdir()) == [], "temporary PDF was not deleted"
    rag.get_client.cache_clear()


def upload(client, url: str) -> dict:
    # TestClient runs background tasks before returning the response.
    response = client.post("/ingest", json={"pdf_url": url})
    assert response.status_code == 202, response.text
    return client.get(f"/documents/{response.json()['document_id']}").json()


def ask(client, document_id: str, question: str = "What is this?"):
    return client.post(
        "/chat", json={"document_id": document_id, "question": question}
    )


def test_ingest_and_chat(api):
    client, folder, url = api
    make_pdf(folder / "a.pdf", ["Zebra migration notes."])

    status = upload(client, url("a.pdf"))

    assert status["status"] == "ready"
    assert status["total_pages"] == 1
    answer = ask(client, status["document_id"])
    assert answer.status_code == 200
    assert "Zebra migration notes." in answer.json()["answer"]


def test_large_pdf_with_many_batches(api):
    client, folder, url = api
    page = "Large paper sentence about transformers. " * 80
    make_pdf(folder / "big.pdf", [page] * 60, padding_mb=25)
    assert (folder / "big.pdf").stat().st_size > 20 * 1024 * 1024

    status = upload(client, url("big.pdf"))

    assert status["status"] == "ready", status
    assert status["pages_done"] == 60
    collection = rag.get_client().get_collection(f"doc_{status['document_id']}")
    assert collection.count() > rag.EMBED_BATCH_SIZE


def test_documents_do_not_overwrite_each_other(api):
    client, folder, url = api
    make_pdf(folder / "one.pdf", ["Only about apples."])
    make_pdf(folder / "two.pdf", ["Only about bridges."])

    first = upload(client, url("one.pdf"))
    second = upload(client, url("two.pdf"))

    first_answer = ask(client, first["document_id"]).json()["answer"]
    second_answer = ask(client, second["document_id"]).json()["answer"]
    assert "apples" in first_answer and "bridges" not in first_answer
    assert "bridges" in second_answer and "apples" not in second_answer


def test_index_survives_restart(api):
    client, folder, url = api
    make_pdf(folder / "keep.pdf", ["Persistent knowledge."])
    document_id = upload(client, url("keep.pdf"))["document_id"]

    rag._jobs.clear()
    rag.get_client.cache_clear()

    assert client.get(f"/documents/{document_id}").json()["status"] == "ready"
    assert "Persistent knowledge." in ask(client, document_id).json()["answer"]


@pytest.mark.parametrize(
    "name, expected",
    [
        ("scanned.pdf", "No text found"),
        ("locked.pdf", "password protected"),
        ("broken.pdf", "not a readable PDF"),
        ("missing.pdf", "HTTP 404"),
    ],
)
def test_bad_files_fail_with_a_clear_message(api, name, expected):
    client, folder, url = api
    make_pdf(folder / "scanned.pdf", [""])
    make_pdf(folder / "locked.pdf", ["secret"], password="pw")
    (folder / "broken.pdf").write_bytes(b"this is not a pdf")

    status = upload(client, url(name))

    assert status["status"] == "failed"
    assert expected in status["error"]
    assert ask(client, status["document_id"]).status_code == 404


@pytest.mark.parametrize(
    "pdf_url",
    [
        "http://169.254.169.254/latest/meta-data",
        "http://example.com/storage/v1/object/public/pdfs/a.pdf",
        "file:///etc/passwd",
    ],
)
def test_only_own_storage_links_are_accepted(api, pdf_url):
    client, _, _ = api

    assert client.post("/ingest", json={"pdf_url": pdf_url}).status_code == 400


def test_rate_limit_is_retried(api, monkeypatch):
    client, folder, url = api
    make_pdf(folder / "limited.pdf", ["Slow down."])
    calls = []

    class Flaky(DeterministicFakeEmbedding):
        def embed_documents(self, texts):
            calls.append(len(texts))
            if len(calls) == 1:
                raise RuntimeError("429 RESOURCE_EXHAUSTED")
            return super().embed_documents(texts)

    flaky = Flaky(size=64)
    monkeypatch.setattr(rag, "get_embeddings", lambda: flaky)
    monkeypatch.setattr(rag.time, "sleep", lambda seconds: None)

    assert upload(client, url("limited.pdf"))["status"] == "ready"
    assert len(calls) == 2


def test_model_failure_is_reported(api, monkeypatch):
    client, folder, url = api
    make_pdf(folder / "m.pdf", ["Some text."])
    document_id = upload(client, url("m.pdf"))["document_id"]

    def broken(_):
        raise RuntimeError("model offline")

    monkeypatch.setattr(rag, "get_llm", lambda: RunnableLambda(broken))
    response = ask(client, document_id)

    assert response.status_code == 502
    assert "model offline" not in response.text


def test_question_limit(api, monkeypatch):
    client, folder, url = api
    make_pdf(folder / "q.pdf", ["Limited."])
    document_id = upload(client, url("q.pdf"))["document_id"]
    monkeypatch.setitem(config.DAILY_LIMITS, "questions", 2)

    # Unknown documents do not use up the allowance.
    assert ask(client, "0" * 32).status_code == 404
    codes = [ask(client, document_id).status_code for _ in range(3)]
    assert codes == [200, 200, 429]
    assert "Daily limit" in ask(client, document_id).json()["detail"]


def test_upload_limit(api, monkeypatch):
    client, folder, url = api
    make_pdf(folder / "u.pdf", ["Limited."])
    monkeypatch.setitem(config.DAILY_LIMITS, "uploads", 1)

    assert upload(client, url("u.pdf"))["status"] == "ready"
    response = client.post("/ingest", json={"pdf_url": url("u.pdf")})
    assert response.status_code == 429


def test_page_limit_stops_before_embedding(api, monkeypatch):
    client, folder, url = api
    make_pdf(folder / "p.pdf", ["one", "two", "three"])
    monkeypatch.setitem(config.DAILY_LIMITS, "pages", 2)

    status = upload(client, url("p.pdf"))

    assert status["status"] == "failed"
    assert "Daily limit" in status["error"]
    assert rag.get_client().list_collections() == []


def test_limits_reset_next_day(api, monkeypatch):
    monkeypatch.setitem(config.DAILY_LIMITS, "questions", 1)
    path = Path(config.CHROMA_DIR) / "usage.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text('{"date": "2000-01-01", "questions": 1}')

    limits.consume("questions")
    with pytest.raises(limits.LimitReached):
        limits.consume("questions")


def test_api_key_is_required_when_set(api, monkeypatch):
    client, _, _ = api
    monkeypatch.setattr(config, "BACKEND_API_KEY", "test-key")
    path = f"/documents/{'0' * 32}"

    assert client.get(path).status_code == 401
    assert client.get(path, headers={"X-API-Key": "wrong"}).status_code == 401
    assert client.get(path, headers={"X-API-Key": "test-key"}).status_code == 404
    assert ask(client, "0" * 32).status_code == 401
    assert client.get("/").status_code == 200


def test_invalid_requests(api):
    client, _, _ = api

    assert client.get(f"/documents/{'0' * 32}").status_code == 404
    assert ask(client, "0" * 32).status_code == 404
    assert ask(client, "../etc").status_code == 422
    assert ask(client, "0" * 32, "").status_code == 422
