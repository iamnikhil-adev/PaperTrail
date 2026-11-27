# 📄 AI Research Paper Assistant (Local RAG)

A fully local **Retrieval-Augmented Generation (RAG)** based AI assistant to upload research papers (PDFs) and ask questions grounded strictly in the document content.

Runs completely **offline** using Ollama — no API cost, no data sharing.

---

## 🚀 Features

- Upload Research Papers (PDF)
- Ask Context-Aware Questions
- Local LLM using Llama 3.1
- Local Embeddings using Qwen
- Semantic Search using ChromaDB
- RAM/Disk based large PDF handling
- ChatGPT-like UI (Next.js + shadcn)

---

## 🧠 Tech Stack

**Backend:** FastAPI, LangChain, PyMuPDF, ChromaDB  
**Frontend:** Next.js, Tailwind CSS, shadcn/ui  
**Models:**  
- `llama3.1:8b`  
- `qwen3-embedding:0.6b`

---

## ⚙️ Setup

### 1. Install Ollama & Models

```bash
ollama pull llama3.1:8b
ollama pull qwen3-embedding:0.6b
````

---

### 2. Backend

```bash
python -m venv venv
venv\Scripts\activate

pip install -r requirements.txt
uvicorn main:app --reload
```

---

### 3. Frontend

```bash
npm install
npx shadcn-ui@latest init
npx shadcn-ui@latest add card button input
npm run dev
```

---

## 📂 Project Structure

```
backend/
frontend/
 ├─ app/
 │   ├─ page.tsx
 │   ├─ upload/page.tsx
 │   └─ assistant/page.tsx
```

---

## 📄 requirements.txt

```
fastapi[standard]
langchain
langchain[google-genai]
langchain_ollama
langchain-community
pypdf
langchain-text-splitters
faiss-cpu
pymupdf
chromadb
python-dotenv
langchain-chroma
```



## 🧑‍💻 Author

Built by **Nikhil Chandwani**


