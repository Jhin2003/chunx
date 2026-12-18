from __future__ import annotations

import re
from ..schemas import ChunkItem, ChunkMetrics, ParsedDocument
from ..tokenizer import get_encoding
from .utils import RawChunk, as_bool, clamp_int, finalize_chunks, flatten_document, page_for_offset


def chunk_token(doc: ParsedDocument, params: dict) -> tuple[list[ChunkItem], ChunkMetrics]:
    """
    Token-Based chunker using tiktoken.
    Settings:
      - tokenizer: 'cl100k_base' | 'o200k_base' (default 'cl100k_base')
      - chunk_size: int tokens (default 150)
      - overlap: int tokens (default 20)
      - strip_newlines: bool (default False)
    """
    tokenizer_name = params.get("tokenizer", "cl100k_base")
    if tokenizer_name not in ("cl100k_base", "o200k_base"):
        tokenizer_name = "cl100k_base"
    chunk_size = clamp_int(params.get("chunk_size"), 150, 10, 8192)
    overlap = clamp_int(params.get("overlap"), 20, 0, max(0, chunk_size - 1))
    strip_newlines = as_bool(params.get("strip_newlines"), False)

    full_text, spans = flatten_document(doc)
    if strip_newlines:
        full_text = re.sub(r"\s*\n+\s*", " ", full_text)
    if not full_text.strip():
        return finalize_chunks([], encoding_name=tokenizer_name)

    enc = get_encoding(tokenizer_name)
    tokens = enc.encode(full_text, disallowed_special=())
    if not tokens:
        return finalize_chunks([], encoding_name=tokenizer_name)

    step = max(1, chunk_size - overlap)
    raw_chunks: list[RawChunk] = []
    char_cursor = 0
    i = 0
    n = len(tokens)
    while i < n:
        end_i = min(n, i + chunk_size)
        chunk_tokens = tokens[i:end_i]
        text = enc.decode(chunk_tokens).strip()
        if text:
            pos = full_text.find(text[:24], max(0, char_cursor - 40))
            page = page_for_offset(pos if pos != -1 else char_cursor, spans)
            raw_chunks.append(RawChunk(text=text, page=page))
        if end_i >= n:
            break
        char_cursor += len(enc.decode(tokens[i : i + step]))
        i += step

    return finalize_chunks(raw_chunks, encoding_name=tokenizer_name)
