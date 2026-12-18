from __future__ import annotations

import re
from ..schemas import ChunkItem, ChunkMetrics, ParsedDocument
from .utils import RawChunk, as_bool, clamp_int, finalize_chunks, flatten_document, page_for_offset


def chunk_fixed(doc: ParsedDocument, params: dict) -> tuple[list[ChunkItem], ChunkMetrics]:
    """
    Fixed-Size chunker.
    Settings:
      - unit: 'chars' | 'words' (default 'chars')
      - chunk_size: int (default 500)
      - overlap: int (default 0)
      - respect_word_boundaries: bool (default True)
      - trim_whitespace: bool (default True)
    """
    unit = params.get("unit", "chars")
    if unit not in ("chars", "words"):
        unit = "chars"
    chunk_size = clamp_int(params.get("chunk_size"), 500, 10, 20000)
    overlap = clamp_int(params.get("overlap"), 0, 0, max(0, chunk_size - 1))
    respect_word_boundaries = as_bool(params.get("respect_word_boundaries"), True)
    trim_whitespace = as_bool(params.get("trim_whitespace"), True)

    full_text, spans = flatten_document(doc)
    if not full_text.strip():
        return finalize_chunks([])

    raw_chunks: list[RawChunk] = []

    if unit == "words":
        matches = list(re.finditer(r"\S+", full_text))
        if not matches:
            return finalize_chunks([])
        step = max(1, chunk_size - overlap)
        i = 0
        while i < len(matches):
            end_idx = min(len(matches), i + chunk_size)
            char_start = matches[i].start()
            char_end = matches[end_idx - 1].end()
            segment = full_text[char_start:char_end]
            if trim_whitespace:
                segment = segment.strip()
            if segment:
                raw_chunks.append(RawChunk(text=segment, page=page_for_offset(char_start, spans)))
            if end_idx >= len(matches):
                break
            i += step
    else:
        n = len(full_text)
        start = 0
        while start < n:
            end = min(n, start + chunk_size)
            if respect_word_boundaries and end < n:
                # Snap backward to whitespace if possible without collapsing chunk
                ws = full_text.rfind(" ", start + max(1, chunk_size // 3), end + 1)
                nl = full_text.rfind("\n", start + max(1, chunk_size // 3), end + 1)
                snap = max(ws, nl)
                if snap > start:
                    end = snap
            segment = full_text[start:end]
            if trim_whitespace:
                segment = segment.strip()
            if segment:
                raw_chunks.append(RawChunk(text=segment, page=page_for_offset(start, spans)))
            if end >= n:
                break
            next_start = max(start + 1, end - overlap)
            if respect_word_boundaries and overlap > 0 and next_start < n:
                # Snap overlap start forward/backward to word boundary if close
                ws_fwd = full_text.find(" ", next_start, min(n, next_start + 24))
                if ws_fwd != -1 and ws_fwd + 1 < end:
                    next_start = ws_fwd + 1
            start = next_start

    return finalize_chunks(raw_chunks)
