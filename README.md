# chunx (ChunkLens)

A full-stack RAG text chunking visualizer built with **FastAPI**, **PyMuPDF**, **tiktoken**, **sentence-transformers (`all-MiniLM-L6-v2`)**, and **React + Vite + TypeScript + Tailwind CSS**.

## Project Structure

```text
chunx/
├── backend/          # FastAPI API, PDF parser, MiniLM embeddings, 8 chunkers
└── frontend/         # Vite + React + TypeScript + Tailwind dark IDE UI
```

## Prerequisites

- Python 3.11+
- Node.js 18+

## 1. Run the Backend

```bash
cd backend
python -m venv .venv

# Windows (PowerShell)
.\.venv\Scripts\Activate.ps1
# macOS / Linux
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

> The first time you run Semantic chunking (or on background startup warmup), `sentence-transformers/all-MiniLM-L6-v2` (~90 MB) is downloaded once and cached locally by Hugging Face.

## 2. Run the Frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite proxies all `/api` requests to `http://127.0.0.1:8000`.

## Implemented Chunking Strategies

1. **Fixed-Size** (`fixed`) — chars/words, overlap, word boundaries, whitespace trim
2. **Sliding Window** (`sliding`) — chars/words/tokens, window size, stride with derived overlap %
3. **Token-Based** (`token`) — `tiktoken` (`cl100k_base` / `o200k_base`), token overlap, newline stripping
4. **Sentence-Based** (`sentence`) — sentence count, overlap, optional max char cap, abbreviation-safe splitting
5. **Recursive Character** (`recursive`) — ordered interactive separator hierarchy + keep-separator mode
6. **Document / Structure-Aware** (`document`) — PDF pages, Markdown headings, or paragraphs with recursive fallback
7. **Hierarchical Parent–Child** (`hierarchical`) — nested parent/child brackets or children-only view
8. **Semantic (MiniLM)** (`semantic`) — cached `all-MiniLM-L6-v2` sentence-window cosine similarity with percentile, threshold, or std-dev breakpoints
