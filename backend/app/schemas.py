from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field


StrategyName = Literal[
    "fixed",
    "sliding",
    "token",
    "sentence",
    "recursive",
    "document",
    "hierarchical",
    "semantic",
]


class PageContent(BaseModel):
    page: int
    text: str


class ParsedDocument(BaseModel):
    doc_id: str
    filename: str
    page_count: int
    total_chars: int
    total_tokens: int
    pages: list[PageContent]


class DocumentMetadataResponse(BaseModel):
    doc_id: str
    filename: str
    page_count: int
    total_chars: int
    total_tokens: int


class HealthResponse(BaseModel):
    status: str
    embedding_model: str
    model_loaded: bool


class ChunkRequest(BaseModel):
    doc_id: str = "sample"
    strategy: StrategyName = "recursive"
    params: dict[str, Any] = Field(default_factory=dict)


class ChunkItem(BaseModel):
    id: str
    index: int
    text: str
    page: int
    char_count: int
    token_count: int
    overlap_text: str = ""
    overlap_chars: int = 0
    overlap_tokens: int = 0
    parent_id: str | None = None
    heading: str | None = None
    boundary_similarity: float | None = None
    role: Literal["parent", "child"] | None = None


class ChunkMetrics(BaseModel):
    total_chunks: int
    total_tokens: int
    avg_chunk_size: float
    min_tokens: int
    max_tokens: int
    overlap_ratio: float | None = None


class ChunkResponse(BaseModel):
    doc_id: str
    strategy: StrategyName
    compute_ms: float
    metrics: ChunkMetrics
    chunks: list[ChunkItem]
