from __future__ import annotations

import re
from ..schemas import ChunkItem, ChunkMetrics, ParsedDocument
from ..tokenizer import get_encoding
from .utils import RawChunk, as_bool, clamp_int, finalize_chunks, flatten_document, page_for_offset


def chunk_sliding(doc: ParsedDocument, params: dict) -> tuple[list[ChunkItem], ChunkMetrics]:
    """
    Sliding Window chunker.
    Settings:
      - unit: 'chars' | 'words' | 'tokens' (default 'words')
      - window_size: int (default 80)
      - stride: int (default 60; clamped 1 <= stride <= window_size)
      - align_word_boundaries: bool (default True)
    """
    unit = params.get("unit", "words")
    if unit not in ("chars", "words", "tokens"):
        unit = "words"
    window_size = clamp_int(params.get("window_size"), 80, 2, 20000)
    stride = clamp_int(params.get("stride"), max(1, int(window_size * 0.75)), 1, window_size)
    align_word_boundaries = as_bool(params.get("align_word_boundaries"), True)

    full_text, spans = flatten_document(doc)
    if not full_text.strip():
        return finalize_chunks([])

    raw_chunks: list[RawChunk] = []

    if unit == "tokens":
        enc = get_encoding("cl100k_base")
        tokens = enc.encode(full_text, disallowed_special=())
        if not tokens:
            return finalize_chunks([])
        total_toks = len(tokens)
        i = 0
        char_cursor = 0
        while i < total_toks:
            end_i = min(total_toks, i + window_size)
            window_text = enc.decode(tokens[i:end_i]).strip()
            if window_text:
                pos = full_text.find(window_text[:24], max(0, char_cursor - 50))
                page = page_for_offset(pos if pos != -1 else char_cursor, spans)
                raw_chunks.append(RawChunk(text=window_text, page=page))
            if end_i >= total_toks:
                break
            step_text = enc.decode(tokens[i : i + stride])
            char_cursor += len(step_text)
            i += stride
    elif unit == "words":
        matches = list(re.finditer(r"\S+", full_text))
        if not matches:
            return finalize_chunks([])
        i = 0
        while i < len(matches):
            end_i = min(len(matches), i + window_size)
            char_start = matches[i].start()
            char_end = matches[end_i - 1].end()
            segment = full_text[char_start:char_end].strip()
            if segment:
                raw_chunks.append(RawChunk(text=segment, page=page_for_offset(char_start, spans)))
            if end_i >= len(matches):
                break
            i += stride
    else:
        n = len(full_text)
        start = 0
        while start < n:
            end = min(n, start + window_size)
            if align_word_boundaries and end < n:
                snap = full_text.rfind(" ", start + max(1, window_size // 3), end + 1)
                if snap > start:
                    end = snap
            segment = full_text[start:end].strip()
            if segment:
                raw_chunks.append(RawChunk(text=segment, page=page_for_offset(start, spans)))
            if end >= n:
                break
            next_start = start + stride
            if align_word_boundaries and next_start < n:
                ws = full_text.find(" ", next_start, min(n, next_start + 20))
                if ws != -1 and ws + 1 < end:
                    next_start = ws + 1
            start = max(start + 1, next_start)

    return finalize_chunks(raw_chunks)
