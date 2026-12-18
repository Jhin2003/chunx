from __future__ import annotations

from contextlib import asynccontextmanager
import threading
import time
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from .chunkers import run_chunker
from .embeddings import MODEL_NAME, is_model_loaded, preload_model
from .pdf_parser import UnextractablePDFError, parse_uploaded_file
from .schemas import (
    ChunkRequest,
    ChunkResponse,
    DocumentMetadataResponse,
    HealthResponse,
)
from .store import document_store

MAX_UPLOAD_BYTES = 25 * 1024 * 1024  # 25 MB


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Warm up MiniLM in a background thread so uvicorn starts immediately
    t = threading.Thread(target=preload_model, daemon=True)
    t.start()
    yield


app = FastAPI(title="chunx API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        embedding_model=MODEL_NAME,
        model_loaded=is_model_loaded(),
    )


@app.get("/api/documents/sample", response_model=DocumentMetadataResponse)
def get_sample_document() -> DocumentMetadataResponse:
    doc = document_store.get_sample()
    return DocumentMetadataResponse(
        doc_id=doc.doc_id,
        filename=doc.filename,
        page_count=doc.page_count,
        total_chars=doc.total_chars,
        total_tokens=doc.total_tokens,
    )


@app.post("/api/documents/upload", response_model=DocumentMetadataResponse)
async def upload_document(file: UploadFile = File(...)) -> DocumentMetadataResponse:
    filename = file.filename or "uploaded.txt"
    raw_bytes = await file.read()
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail="File exceeds the 25 MB upload limit.",
        )

    try:
        doc = parse_uploaded_file(filename, raw_bytes)
    except UnextractablePDFError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    document_store.put(doc)
    return DocumentMetadataResponse(
        doc_id=doc.doc_id,
        filename=doc.filename,
        page_count=doc.page_count,
        total_chars=doc.total_chars,
        total_tokens=doc.total_tokens,
    )


@app.post("/api/chunk", response_model=ChunkResponse)
def chunk_document_endpoint(req: ChunkRequest) -> ChunkResponse:
    doc = document_store.get(req.doc_id)
    if doc is None:
        raise HTTPException(
            status_code=404,
            detail=f"Document '{req.doc_id}' not found in session store.",
        )

    t0 = time.perf_counter()
    chunks, metrics = run_chunker(doc, req.strategy, req.params)
    compute_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    return ChunkResponse(
        doc_id=doc.doc_id,
        strategy=req.strategy,
        compute_ms=compute_ms,
        metrics=metrics,
        chunks=chunks,
    )
