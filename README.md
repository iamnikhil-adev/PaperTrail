# 📄 PaperTrail

A **Retrieval-Augmented Generation (RAG)** research assistant: upload research papers (PDFs) and ask questions answered strictly from the document's content.

Runs with cloud services by default (Supabase for file storage, Google Gemini for the models). The models can also run locally with Ollama.

---

## 🚀 Features

- Upload research papers (PDF), with indexing progress
- Ask context-aware questions
- Semantic search using ChromaDB
- Each paper gets its own index, kept on disk
- Large PDFs are uploaded straight to storage and processed in small batches
- Dark, ChatGPT-like UI (Next.js + shadcn/ui)
- Password lock and daily usage limits

---

## 🧠 Tech Stack

**Backend:** FastAPI, LangChain, PyMuPDF, ChromaDB  
**Frontend:** Next.js, Tailwind CSS, shadcn/ui  
**Storage:** Supabase Storage  
**Models:**

| Provider | Chat model | Embedding model |
|---|---|---|
| `gemini` (default) | `gemini-3.6-flash`, falling back to `gemini-3.5-flash-lite` | `gemini-embedding-001` |
| `ollama` | `llama3.1:8b` | `qwen3-embedding:0.6b` |

---

## 🔄 How it works

```
Browser ── 1. asks for an upload link ──▶ Next.js API ──▶ Supabase
Browser ── 2. uploads the PDF ─────────────────────────▶ Supabase (private bucket)
Browser ── 3. starts indexing ─────────▶ Next.js API ──▶ FastAPI
                                                          download → split → embed → ChromaDB
Browser ── 4. asks questions ──────────▶ Next.js API ──▶ FastAPI → top 10 chunks → LLM
```

---

## ⚙️ Setup

You need Python 3.11, Node.js 20.9 or newer, a Supabase project and a Gemini API key.

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com/dashboard).
2. In **Storage**, create a bucket named `pdfs`. Keep it **private**.
3. Copy the project URL and the `service_role` key from the project's API settings.

### 2. Gemini API key

Create one at [Google AI Studio](https://aistudio.google.com/api-keys).

### 3. Backend

```powershell
cd backend
uv venv venv --python 3.11.9
uv pip install --python venv\Scripts\python.exe -r requirements.txt
copy .env.example .env
```

Fill in `GOOGLE_API_KEY` and `SUPABASE_URL` in `backend/.env`, then start it:

```powershell
venv\Scripts\python.exe -m uvicorn main:app --reload
```

Without `uv`, use `python -m venv venv` and `pip install -r requirements.txt` with Python 3.11.

### 4. Frontend

In a second terminal:

```powershell
cd frontend
npm ci
copy .env.example .env.local
```

Fill in `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `frontend/.env.local`, then:

```powershell
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Optional: local models with Ollama

Install [Ollama](https://ollama.com), pull the models, and set `LLM_PROVIDER=ollama` in `backend/.env`. Supabase is still used for file storage.

```powershell
ollama pull llama3.1:8b
```

```powershell
ollama pull qwen3-embedding:0.6b
```

---

## 🔒 Access and usage limits

| Setting | Where | What it does |
|---|---|---|
| `APP_PASSWORD` | frontend | Password for the whole app. Any user name works. A production build refuses all requests until it is set. |
| `APP_OPEN` | frontend | Set to `true` to run the app without the password. Optional and off by default; the daily limits still apply. |
| `OWNER_ACCESS_TOKEN` | frontend | Optional long random value. Opening the site once with `?owner=<value>` lets that browser skip the password. |
| `BACKEND_API_KEY` | both | The backend only answers requests carrying this key. Use a long random value. |
| `MAX_QUESTIONS_PER_DAY` | backend | Default 100 |
| `MAX_UPLOADS_PER_DAY` | backend | Default 20 |
| `MAX_PAGES_PER_DAY` | backend | Default 2000 |

The daily limits reduce usage but cannot guarantee a bill of zero. To never be charged, keep the Gemini key on the free tier (no billing account linked in Google AI Studio) and keep Supabase and your hosting on their free plans. Limits are counted in a file next to the index, so they start over if the server's disk is wiped.

---

## ☁️ Deployment

**Backend (Render web service)**

| Setting | Value |
|---|---|
| Root directory | `backend` |
| Build command | `pip install -r requirements.txt` |
| Start command | `uvicorn main:app --host 0.0.0.0 --port $PORT` |
| Environment | `LLM_PROVIDER=gemini`, `GOOGLE_API_KEY`, `SUPABASE_URL`, `BACKEND_API_KEY` |

**Frontend (for example Vercel)**

Set the root directory to `frontend` and add `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `BACKEND_URL` (the Render address), `BACKEND_API_KEY` and `APP_PASSWORD`.

---

## 🧪 Checks

```powershell
cd backend
uv pip install --python venv\Scripts\python.exe -r requirements-dev.txt
venv\Scripts\python.exe -m pytest
```

```powershell
cd frontend
npm run lint
npm run build
```

The backend tests use fake models and a local stand-in for storage, so they need no keys.

---

## ⚠️ Limitations

- The app sets no PDF size limit, but your services do. Supabase limits the size of each file by plan (50 MB on the free plan), and free model tiers limit how fast a large paper can be indexed.
- On hosts without a persistent disk (such as Render's free plan), indexes are lost when the server restarts, and papers must be uploaded again.
- Scanned (image-only) PDFs are not supported.
- There are no user accounts: everyone with the app password shares the same limits.
- Run a single backend process: indexing progress is held in memory.

---

## 📂 Project Structure

```
backend/
 ├─ main.py      API routes
 ├─ rag.py       PDF indexing and answering
 ├─ limits.py    daily usage limits
 ├─ config.py    settings
 └─ tests/
frontend/
 ├─ app/
 │   ├─ page.tsx
 │   ├─ upload/page.tsx
 │   ├─ assistant/
 │   └─ api/     upload, ingest, documents, chat
 ├─ components/ui/
 └─ lib/
```

---

## 🧑‍💻 Author

Built by **Nikhil Chandwani**
