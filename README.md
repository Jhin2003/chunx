<div align="center">

# Chunx

**Interactive local-first RAG text chunking visualizer — inspect boundaries, token budgets, overlaps, and MiniLM semantic splits in real time.**

[![React](https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![PyMuPDF](https://img.shields.io/badge/PyMuPDF-1.25+-FF6B00?style=flat-square)](https://pymupdf.readthedocs.io/)
[![MiniLM](https://img.shields.io/badge/MiniLM-all--MiniLM--L6--v2-FFD21E?style=flat-square&logo=huggingface&logoColor=black)](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2)

<br />

<img src="./docs/screenshots/hero-recursive.png" alt="Chunx main workspace showing Recursive Character chunking with highlighted overlaps and live token metrics" width="100%" />

</div>

---

## Overview & Why Chunx?

Chunking is one of the highest-leverage decisions in any Retrieval-Augmented Generation (RAG) pipeline, yet it is usually tuned blindly in code. A chunk size that looks reasonable on paper can slice mid-sentence, duplicate too many overlap tokens, or merge unrelated topics into a single noisy embedding vector.

**Chunx** makes chunking tangible:

- **100% local, zero API keys required** — parses PDFs locally with **PyMuPDF**, counts exact BPE tokens with **tiktoken**, and computes real semantic breakpoints using **`sentence-transformers/all-MiniLM-L6-v2`** on CPU.
- **Instant visual feedback** — every slider, toggle, and separator reorder debounces (`180 ms`) into live re-chunking with real-time token, char, overlap, and latency metrics.
- **Inspect overlaps & boundaries** — click any chunk card to highlight its shared overlap text across adjacent chunks, toggle overlap banners, or copy individual chunks / full JSON output.
- **Bring your own documents** — drag-and-drop or upload `.pdf`, `.txt`, or `.md` files (up to 25 MB), or explore immediately with the built-in 3-page RAG guide (`sample_rag_guide.md`).

---

## Visual Feature Walkthrough

### Semantic Chunking with Local MiniLM Embeddings
Embeds sliding sentence windows (`buffer_size` 1–3) with `all-MiniLM-L6-v2` and splits where adjacent cosine similarity drops—displaying exact boundary similarity scores between chunks.

![Chunx Semantic MiniLM view displaying cosine similarity boundary scores between chunks](./docs/screenshots/semantic-minilm.png)

### Hierarchical Parent–Child Nesting
Visualizes parent–child indexing used in small-to-big retrieval: small child chunks for sharp vector matching grouped inside their parent passage cards (with a toggle for `children only` view).

![Chunx Hierarchical Parent-Child view showing nested child chunks inside a parent container](./docs/screenshots/hierarchical-view.png)

### Structure-Aware Document Splitting
Splits along Markdown headings, PDF pages, or paragraphs while preserving page boundaries, attaching section heading badges, and falling back to recursive splitting when a section exceeds `max_section_size`.

![Chunx Document Structure-Aware view showing heading-based chunks across pages](./docs/screenshots/strategy-comparison.png)

---

## Supported Chunking Strategies

Chunx implements **8 chunking strategies** in `backend/app/chunkers/`:

| Strategy | ID | How It Splits | Configurable Parameters | Best Used For |
| :--- | :--- | :--- | :--- | :--- |
| **Fixed-Size** | `fixed` | Slices text into uniform character or word blocks with optional word-boundary snapping. | `unit` (`chars` \| `words`), `chunk_size`, `overlap`, `respect_word_boundaries`, `trim_whitespace` | Fast baselines, uniform logs, or unstructured plain text. |
| **Sliding Window** | `sliding` | Advances a fixed window by a configurable stride so adjacent chunks share dense context (displays derived overlap %). | `unit` (`chars` \| `words` \| `tokens`), `window_size`, `stride`, `align_word_boundaries` | High-recall search where facts often straddle chunk boundaries. |
| **Token-Based (tiktoken)** | `token` | Encodes text into exact OpenAI BPE tokens (`cl100k_base` / `o200k_base`) and slices by token budget. | `tokenizer` (`cl100k_base` \| `o200k_base`), `chunk_size`, `overlap`, `strip_newlines` | Guaranteeing chunks fit strict embedding or LLM token limits. |
| **Sentence-Based** | `sentence` | Groups complete sentences using abbreviation- and decimal-safe splitting (`Dr.`, `e.g.`, `3.14`). | `sentences_per_chunk`, `sentence_overlap`, `min_sentence_length`, `use_max_chars` / `max_chars`, `abbrev_safe` | Prose, articles, and Q&A corpora where grammatical completeness matters. |
| **Recursive Character** | `recursive` | Tries an interactive priority list of separators (`\n\n`, `\n`, `. `, `" "`, `""`) until pieces fit `chunk_size`. | `chunk_size`, `chunk_overlap`, `separators` (reorderable/custom), `keep_separator` (`none` \| `start` \| `end`) | Best general-purpose default for mixed technical docs and guides. |
| **Document / Structure-Aware** | `document` | Splits along PDF pages, Markdown headings (`#`–`######`), or paragraphs with recursive fallback for oversized sections. | `split_level` (`pages` \| `markdown_headers` \| `paragraphs`), `use_max_section_size` / `max_section_size`, `prepend_heading`, `preserve_page_boundaries` | Manuals, specs, Markdown wikis, and structured PDFs. |
| **Hierarchical Parent–Child** | `hierarchical` | Creates large parent passages and splits each into smaller child chunks linked via `parent_id`. | `parent_chunk_size`, `parent_overlap`, `child_chunk_size`, `child_overlap`, `display_mode` (`nested` \| `children_only`) | Parent-document / small-to-big RAG retrieval pipelines. |
| **Semantic (MiniLM)** | `semantic` | Computes L2-normalized `all-MiniLM-L6-v2` embeddings over sliding sentence windows and splits at cosine similarity drops. | `breakpoint_mode` (`percentile` \| `threshold` \| `std_dev`), `sensitivity`, `buffer_size` (1–3), `min_chunk_size`, `max_chunk_size`, `show_boundary_similarity` | Long-form documents with topic shifts that lack explicit headings. |

---

## Architecture & Tech Stack

```text
chunx/
├── backend/                     # FastAPI server, PDF parser, MiniLM embeddings, 8 chunkers
│   ├── requirements.txt
│   └── app/
│       ├── main.py              # REST endpoints, CORS, 25 MB upload limit, startup warmup
│       ├── pdf_parser.py        # PyMuPDF (+ optional pymupdf4llm) extraction & sample doc
│       ├── embeddings.py        # Cached all-MiniLM-L6-v2 loader & LRU window embedding cache
│       ├── tokenizer.py         # Cached tiktoken (cl100k_base / o200k_base) token counter
│       ├── store.py             # Thread-safe in-memory LRU document store (max 20 docs)
│       ├── schemas.py           # Pydantic v2 request/response models
│       └── chunkers/            # fixed, sliding, token, sentence, recursive, document, hierarchical, semantic
├── frontend/                    # React + Vite + TypeScript + Tailwind dark IDE UI
│   ├── package.json
│   ├── vite.config.ts           # Dev server on :5173 with /api -> http://127.0.0.1:8000 proxy
│   └── src/
│       ├── App.tsx              # State, health polling, 180 ms debounced AbortController chunking
│       ├── api.ts               # Typed fetch wrappers for /api/*
│       ├── types.ts             # Strategy metadata, defaults, and TypeScript interfaces
│       └── components/          # TopBar, Sidebar, Controls, ReadingCanvas
└── docs/
    └── screenshots/             # HiDPI (1440×900 @2x) application screenshots
```

- **Frontend**: React 18, TypeScript 5.7, Vite 6, Tailwind CSS 3.4, Lucide icons.
- **Backend**: FastAPI, Uvicorn, Pydantic v2, PyMuPDF (`pymupdf`), `tiktoken`, NumPy, `sentence-transformers` (`all-MiniLM-L6-v2`).

---

## Local Setup & Quick Start

### Prerequisites
- **Python 3.11+**
- **Node.js 18+** (with `npm`)

### 1. Start the Backend (`http://127.0.0.1:8000`)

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

> **Model download & offline mode:** On first run, `sentence-transformers/all-MiniLM-L6-v2` (~90 MB) is downloaded once in a background startup thread and cached locally by Hugging Face. Once cached, you can optionally set `HF_HUB_OFFLINE=1` to skip Hub update checks on startup.

### 2. Start the Frontend (`http://localhost:5173`)

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open **[http://localhost:5173](http://localhost:5173)**. Vite automatically proxies all `/api` requests to `http://127.0.0.1:8000`.

### Production Frontend Build

```bash
cd frontend
npm run build
```

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Returns `{ status, embedding_model, model_loaded }` for live MiniLM warmup status. |
| `GET` | `/api/documents/sample` | Loads metadata for the built-in 3-page `sample_rag_guide.md`. |
| `POST` | `/api/documents/upload` | Accepts `multipart/form-data` (`file`) for `.pdf`, `.txt`, or `.md` files up to **25 MB**. Returns `422` if a PDF has no selectable text layer. |
| `POST` | `/api/chunk` | Body: `{ doc_id, strategy, params }`. Returns `{ doc_id, strategy, compute_ms, metrics, chunks }`. |

---

## Configuration & Limits

- **Max upload size**: `25 MB` (`MAX_UPLOAD_BYTES` in `backend/app/main.py`)
- **Supported file types**: `.pdf` (selectable text layer required), `.txt`, `.md`
- **Session document store**: In-memory LRU cache holding up to `20` uploaded documents (`backend/app/store.py`)
- **Embedding model**: `sentence-transformers/all-MiniLM-L6-v2` on CPU, window text capped at `900` chars (~200–230 word-pieces) to stay within MiniLM's 256 word-piece limit, with an LRU cache of `16` window-embedding sets (`backend/app/embeddings.py`)
