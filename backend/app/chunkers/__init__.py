from __future__ import annotations

from typing import Callable
from ..schemas import ChunkItem, ChunkMetrics, ParsedDocument, StrategyName
from .document import chunk_document
from .fixed import chunk_fixed
from .hierarchical import chunk_hierarchical
from .recursive import chunk_recursive
from .semantic import chunk_semantic
from .sentence import chunk_sentence
from .sliding import chunk_sliding
from .token_chunker import chunk_token

ChunkerFn = Callable[[ParsedDocument, dict], tuple[list[ChunkItem], ChunkMetrics]]

CHUNKER_REGISTRY: dict[StrategyName, ChunkerFn] = {
    "fixed": chunk_fixed,
    "sliding": chunk_sliding,
    "token": chunk_token,
    "sentence": chunk_sentence,
    "recursive": chunk_recursive,
    "document": chunk_document,
    "hierarchical": chunk_hierarchical,
    "semantic": chunk_semantic,
}


def run_chunker(
    doc: ParsedDocument, strategy: StrategyName, params: dict
) -> tuple[list[ChunkItem], ChunkMetrics]:
    fn = CHUNKER_REGISTRY[strategy]
    return fn(doc, params)
