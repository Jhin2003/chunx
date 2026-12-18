from __future__ import annotations

from collections import OrderedDict
import re
import threading
import numpy as np
from sentence_transformers import SentenceTransformer

MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"
# all-MiniLM-L6-v2 has a 256 word-piece sequence limit; we cap combined window
# text at ~900 chars (~200-230 word-pieces) so trailing sentences in a window
# are not silently truncated before encoding.
MAX_WINDOW_CHARS = 900

_model_lock = threading.Lock()
_model: SentenceTransformer | None = None

_cache_lock = threading.Lock()
_MAX_CACHE_ENTRIES = 16
# Cache key: (doc_id, buffer_size, abbrev_safe) -> (sentences, window_embeddings)
_window_cache: OrderedDict[tuple[str, int, bool], tuple[list[tuple[str, int]], np.ndarray]] = OrderedDict()


def is_model_loaded() -> bool:
    return _model is not None


def get_embedding_model() -> SentenceTransformer:
    """Lazy-load and return the singleton all-MiniLM-L6-v2 model."""
    global _model
    if _model is not None:
        return _model
    with _model_lock:
        if _model is None:
            _model = SentenceTransformer(MODEL_NAME, device="cpu")
        return _model


def preload_model() -> None:
    """Optional background warmup helper."""
    get_embedding_model()


def _truncate_window(text: str) -> str:
    if len(text) <= MAX_WINDOW_CHARS:
        return text
    return text[:MAX_WINDOW_CHARS]


def get_or_compute_window_embeddings(
    doc_id: str,
    sentences_with_pages: list[tuple[str, int]],
    buffer_size: int,
    abbrev_safe: bool,
) -> tuple[list[tuple[str, int]], np.ndarray]:
    """
    Build sliding sentence windows [i - buffer_size : i + buffer_size + 1],
    encode them with normalized MiniLM embeddings, and cache by
    (doc_id, buffer_size, abbrev_safe).
    """
    key = (doc_id, buffer_size, abbrev_safe)
    with _cache_lock:
        cached = _window_cache.get(key)
        if cached is not None:
            _window_cache.move_to_end(key)
            return cached

    n = len(sentences_with_pages)
    if n == 0:
        return [], np.zeros((0, 384), dtype=np.float32)

    windows: list[str] = []
    for i in range(n):
        start = max(0, i - buffer_size)
        end = min(n, i + buffer_size + 1)
        combined = " ".join(sentences_with_pages[j][0] for j in range(start, end))
        windows.append(_truncate_window(combined))

    model = get_embedding_model()
    embeddings = model.encode(
        windows,
        batch_size=32,
        normalize_embeddings=True,
        show_progress_bar=False,
        convert_to_numpy=True,
    )
    embeddings = np.asarray(embeddings, dtype=np.float32)

    with _cache_lock:
        _window_cache[key] = (sentences_with_pages, embeddings)
        _window_cache.move_to_end(key)
        while len(_window_cache) > _MAX_CACHE_ENTRIES:
            _window_cache.popitem(last=False)

    return sentences_with_pages, embeddings
