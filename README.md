<div align="center">

# 📄 PaperTrail

### Read every paper closely, once.

Upload a research paper and ask it questions. Answers come from your PDF, not from guesswork.

![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)
![React 19](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.165-009688?logo=fastapi&logoColor=white)
![Python 3.11](https://img.shields.io/badge/Python-3.11-3776ab?logo=python&logoColor=white)
![Backend tests: 19](https://img.shields.io/badge/backend%20tests-19-blue)

<img src="frontend/public/screenshot-home-dark.png" alt="PaperTrail home page, dark theme" width="900">

</div>

---

## 📸 Screenshots

| Home (light) | Upload | Ask |
|:---:|:---:|:---:|
| <img src="frontend/public/screenshot-home-light.png" alt="Home page, light theme" width="300"> | <img src="frontend/public/screenshot-upload.png" alt="Upload page" width="300"> | <img src="frontend/public/screenshot-assistant.png" alt="Question page with suggested questions" width="300"> |

---

## ✨ Features

- 📤 **Upload PDFs** straight to private storage, with page-by-page indexing progress
- 🔍 **Semantic search** over your paper with ChromaDB, one index per document
- 🧷 **Grounded answers**: the model is told to say so when the paper does not contain the answer
- 🌗 **Dark and light themes**
- 🔒 **Password lock**, an optional owner link and daily usage limits
- 🖥️ **Cloud or local models**: Google Gemini by default, Ollama if you prefer

---

## 🔄 How it works

From upload to answer:

```mermaid
flowchart TD
    A([Choose a PDF]) --> B["POST /api/upload<br/>one-time upload link"]
    B --> C[("Browser uploads to the<br/>private Supabase bucket")]
    C --> D["POST /api/ingest<br/>1 hour signed link"]
    D --> E["FastAPI /ingest<br/>returns a document id"]
    E --> F["Download and read pages<br/>PyMuPDF"]
    F --> G["Split into chunks<br/>800 chars, 200 overlap"]
    G --> H["Embed in batches of 50<br/>retry on rate limits"]
    H --> I[("ChromaDB<br/>one collection per paper")]
    E -. "browser polls /api/documents/id every 1.5 s" .-> J{Ready?}
    I --> J
    J -- yes --> K([Ask a question])
    K --> L["POST /api/chat → FastAPI /chat"]
    L --> M["Retrieve the top 10 chunks"]
    I --> M
    M --> N["Prompt: answer only from this context"]
    N --> O([Answer])
```

---

## 🏗️ Architecture

```mermaid
flowchart LR
    U([Browser])

    subgraph FE["Frontend · Next.js"]
        P["proxy.ts<br/>password and owner link"]
        R["API routes<br/>upload · ingest · documents · chat"]
        P --> R
    end

    subgraph BE["Backend · FastAPI"]
        M["main.py<br/>X-API-Key check"]
        G["rag.py"]
        L["limits.py<br/>daily caps"]
        M --> G
        M --> L
        G --> L
    end

    S[("Supabase Storage<br/>private bucket")]
    C[("ChromaDB<br/>on disk")]
    AI["Gemini or Ollama"]

    U --> P
    U -- "uploads the PDF" --> S
    R -- "signed links" --> S
    R --> M
    G -- "downloads the PDF" --> S
    G --> C
    G --> AI
```

The browser never sees the Supabase service key or the backend key: both stay on the Next.js server.

---

## 🧠 Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4, shadcn/ui, Framer Motion |
| Backend | FastAPI, LangChain, PyMuPDF |
| Vector store | ChromaDB |
| File storage | Supabase Storage |
| Models | Google Gemini (default) or Ollama |

| `LLM_PROVIDER` | Chat model | Embedding model |
|---|---|---|
| `gemini` (default) | `gemini-3.6-flash`, falling back to `gemini-3.5-flash-lite` | `gemini-embedding-001` |
| `ollama` | `llama3.1:8b` | `qwen3-embedding:0.6b` |

---

## 🔢 By the numbers

| What | Value |
|---|---|
| Supported file type | PDF with selectable text |
| PDF size limit in the app | None (your storage plan sets one) |
| Chunk size / overlap | 800 / 200 characters |
| Chunks retrieved per question | 10 |
| Chunks embedded per batch | 50 |
| Longest question | 4,000 characters |
| Questions per day | 100 |
| Uploads per day | 20 |
| Pages indexed per day | 2,000 |
| Backend tests | 19 |

Daily limits reset at midnight UTC.

---

## ⚙️ Setup on Windows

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
```

```powershell
uv venv venv --python 3.11.9
```

```powershell
uv pip install --python venv\Scripts\python.exe -r requirements.txt
```

```powershell
copy .env.example .env
```

Fill in `GOOGLE_API_KEY` and `SUPABASE_URL` in `backend\.env`, then start it:

```powershell
venv\Scripts\python.exe -m uvicorn main:app --reload
```

Without `uv`, use `python -m venv venv` and `venv\Scripts\python.exe -m pip install -r requirements.txt` with Python 3.11.

### 4. Frontend

In a second terminal:

```powershell
cd frontend
```

```powershell
npm ci
```

```powershell
copy .env.example .env.local
```

Fill in `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `frontend\.env.local`, then:

```powershell
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). No password is asked in development unless you set `APP_PASSWORD`.

### Optional: local models with Ollama

Install [Ollama](https://ollama.com), set `LLM_PROVIDER=ollama` in `backend\.env` and pull the models. Supabase is still used for file storage.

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
| `OWNER_ACCESS_TOKEN` | frontend | Optional long random value. Opening the site once with `?owner=<value>` lets that browser skip the password for a year. |
| `APP_OPEN` | frontend | Set to `true` to run the app without the password. Off by default; the daily limits still apply. |
| `BACKEND_API_KEY` | both | The backend only answers requests carrying this key. Required for a public backend: if unset, no key is checked. |
| `MAX_QUESTIONS_PER_DAY` | backend | Default 100, `0` turns it off |
| `MAX_UPLOADS_PER_DAY` | backend | Default 20, `0` turns it off |
| `MAX_PAGES_PER_DAY` | backend | Default 2000, `0` turns it off |

The daily limits reduce usage but cannot guarantee a bill of zero. To never be charged, keep the Gemini key on the free tier (no billing account linked in Google AI Studio) and keep Supabase and your hosting on their free plans.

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
```

```powershell
uv pip install --python venv\Scripts\python.exe -r requirements-dev.txt
```

```powershell
venv\Scripts\python.exe -m pytest
```

```powershell
cd ..\frontend
```

```powershell
npm run lint
```

```powershell
npm run build
```

The backend tests use fake models and a local stand-in for storage, so they need no keys.

---

## ⚠️ Limitations

- **No user accounts.** Access is one shared password (plus the optional owner link), and everyone shares the same daily limits.
- **No scanned PDFs.** Image-only pages have no text to index; there is no OCR.
- **No page citations.** Answers are plain text and do not point back to a page.
- **No chat memory.** Each question is answered on its own, and the conversation is gone after a reload.
- **Uploads are not deleted.** PDFs stay in your Supabase bucket until you remove them there.
- **Indexes live on disk.** On hosts without a persistent disk (such as Render's free plan) they are lost on restart, along with the daily usage count, and papers must be uploaded again.
- **One backend process only:** indexing progress is held in memory.
- **Provider limits apply.** Supabase caps file size by plan, and free model tiers limit how fast a large paper can be indexed.

---

## 📂 Project structure

```
backend/
 ├─ main.py      API routes
 ├─ rag.py       PDF indexing and answering
 ├─ limits.py    daily usage limits
 ├─ config.py    settings
 └─ tests/
frontend/
 ├─ proxy.ts     password lock and owner link
 ├─ app/
 │   ├─ page.tsx
 │   ├─ upload/
 │   ├─ assistant/
 │   └─ api/     upload, ingest, documents, chat
 ├─ components/
 └─ lib/
```

---

## 📜 MIT License

Released under the [MIT License](LICENSE). Copyright © 2026 Nikhil.

## 🧑‍💻 Author

Built by **Nikhil Chandwani**

---

<!-- TODO: replace YOUR-LINKEDIN-HANDLE with the real LinkedIn profile URL -->
Built by [Nikhil](https://github.com/iamnikhil-adev) · [LinkedIn](https://www.linkedin.com/in/YOUR-LINKEDIN-HANDLE) · [chandwani.n.m@gmail.com](mailto:chandwani.n.m@gmail.com)
