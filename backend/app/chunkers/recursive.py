from __future__ import annotations

from ..schemas import ChunkItem, ChunkMetrics, ParsedDocument
from .utils import RawChunk, clamp_int, finalize_chunks, flatten_document, page_for_offset


DEFAULT_SEPARATORS = ["\n\n", "\n", ". ", " ", ""]


def _split_with_separator(text: str, sep: str, keep_separator: str) -> list[str]:
    if sep == "":
        return list(text)
    parts = text.split(sep)
    if keep_separator == "none":
        return [p for p in parts if p]
    if keep_separator == "end":
        out: list[str] = []
        for idx, p in enumerate(parts):
            piece = p + sep if idx < len(parts) - 1 else p
            if piece:
                out.append(piece)
        return out
    # keep_separator == "start"
    out = []
    for idx, p in enumerate(parts):
        piece = (sep + p) if idx > 0 else p
        if piece:
            out.append(piece)
    return out


def recursive_split_text(
    text: str,
    chunk_size: int,
    chunk_overlap: int,
    separators: list[str],
    keep_separator: str = "none",
) -> list[str]:
    """Recursively split text using an ordered hierarchy of separators."""
    if not text:
        return []
    if len(text) <= chunk_size:
        return [text.strip()] if text.strip() else []

    if not separators:
        separators = [""]

    chosen_sep = separators[-1]
    remaining_seps: list[str] = []
    for idx, sep in enumerate(separators):
        if sep == "" or sep in text:
            chosen_sep = sep
            remaining_seps = separators[idx + 1 :]
            break

    splits = _split_with_separator(text, chosen_sep, keep_separator)
    joiner = "" if (chosen_sep == "" or keep_separator != "none") else chosen_sep

    good_splits: list[str] = []
    results: list[str] = []

    def _merge_splits(docs: list[str]) -> list[str]:
        merged: list[str] = []
        current: list[str] = []
        current_len = 0
        sep_len = len(joiner)

        for d in docs:
            d_len = len(d)
            extra = sep_len if current else 0
            if current and current_len + d_len + extra > chunk_size:
                chunk_str = joiner.join(current).strip()
                if chunk_str:
                    merged.append(chunk_str)
                # Pop from front while exceeding overlap or while adding next item still overflows
                while current and (
                    current_len > chunk_overlap
                    or (current_len + d_len + (sep_len if current else 0) > chunk_size and current_len > 0)
                ):
                    removed = current.pop(0)
                    current_len -= len(removed) + (sep_len if current else 0)
                    if current_len < 0:
                        current_len = 0
            current.append(d)
            current_len += d_len + (sep_len if len(current) > 1 else 0)

        tail = joiner.join(current).strip()
        if tail:
            merged.append(tail)
        return merged

    for s in splits:
        if len(s) <= chunk_size:
            good_splits.append(s)
        else:
            if good_splits:
                results.extend(_merge_splits(good_splits))
                good_splits = []
            if not remaining_seps:
                # Hard character slice fallback
                step = max(1, chunk_size - chunk_overlap)
                for start in range(0, len(s), step):
                    piece = s[start : start + chunk_size].strip()
                    if piece:
                        results.append(piece)
                    if start + chunk_size >= len(s):
                        break
            else:
                results.extend(
                    recursive_split_text(
                        s, chunk_size, chunk_overlap, remaining_seps, keep_separator
                    )
                )

    if good_splits:
        results.extend(_merge_splits(good_splits))

    return results


def _decode_escape(sep: str) -> str:
    return sep.replace("\\n", "\n").replace("\\t", "\t")


def chunk_recursive(doc: ParsedDocument, params: dict) -> tuple[list[ChunkItem], ChunkMetrics]:
    """
    Recursive Character chunker.
    Settings:
      - chunk_size: int chars (default 600)
      - chunk_overlap: int chars (default 80)
      - separators: list[str] (default ["\\n\\n", "\\n", ". ", " ", ""])
      - keep_separator: 'none' | 'start' | 'end' (default 'none')
    """
    chunk_size = clamp_int(params.get("chunk_size"), 600, 20, 20000)
    chunk_overlap = clamp_int(params.get("chunk_overlap"), 80, 0, max(0, chunk_size - 1))

    raw_seps = params.get("separators")
    if isinstance(raw_seps, list) and len(raw_seps) > 0:
        separators = [_decode_escape(str(s)) for s in raw_seps]
    else:
        separators = list(DEFAULT_SEPARATORS)

    keep_separator = params.get("keep_separator", "none")
    if keep_separator not in ("none", "start", "end"):
        keep_separator = "none"

    full_text, spans = flatten_document(doc)
    if not full_text.strip():
        return finalize_chunks([])

    pieces = recursive_split_text(
        full_text, chunk_size, chunk_overlap, separators, keep_separator
    )

    raw_chunks: list[RawChunk] = []
    search_cursor = 0
    for piece in pieces:
        pos = full_text.find(piece[:32], max(0, search_cursor - chunk_overlap - 20))
        if pos == -1:
            pos = search_cursor
        else:
            search_cursor = pos + len(piece)
        raw_chunks.append(RawChunk(text=piece, page=page_for_offset(pos, spans)))

    return finalize_chunks(raw_chunks)
