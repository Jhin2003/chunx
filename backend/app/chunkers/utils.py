from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Literal

from ..schemas import ChunkItem, ChunkMetrics, ParsedDocument
from ..tokenizer import count_tokens


@dataclass
class RawChunk:
    text: str
    page: int = 1
    overlap_text: str | None = None
    parent_id: str | None = None
    heading: str | None = None
    boundary_similarity: float | None = None
    role: Literal["parent", "child"] | None = None
    id_override: str | None = None


def clamp_int(value: object, default: int, lo: int, hi: int) -> int:
    try:
        v = int(value)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return default
    return max(lo, min(hi, v))


def clamp_float(value: object, default: float, lo: float, hi: float) -> float:
    try:
        v = float(value)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return default
    return max(lo, min(hi, v))


def as_bool(value: object, default: bool) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        return value.lower() in ("1", "true", "yes", "on")
    return default


def flatten_document(doc: ParsedDocument) -> tuple[str, list[tuple[int, int, int]]]:
    """
    Join document pages with '\\n\\n' and return (full_text, page_spans)
    where each span is (start_char, end_char, page_number).
    """
    parts: list[str] = []
    spans: list[tuple[int, int, int]] = []
    cursor = 0
    for idx, p in enumerate(doc.pages):
        if idx > 0:
            parts.append("\n\n")
            cursor += 2
        start = cursor
        parts.append(p.text)
        cursor += len(p.text)
        spans.append((start, cursor, p.page))
    return "".join(parts), spans


def page_for_offset(offset: int, spans: list[tuple[int, int, int]]) -> int:
    for start, end, page in spans:
        if offset <= end:
            return page
    return spans[-1][2] if spans else 1


def detect_suffix_prefix_overlap(prev_text: str, curr_text: str) -> str:
    """Find the longest exact suffix of prev_text that is a prefix of curr_text."""
    if not prev_text or not curr_text:
        return ""
    max_len = min(len(prev_text), len(curr_text))
    # Limit search window for speed on very large chunks
    search_limit = min(max_len, 4000)
    for length in range(search_limit, 0, -1):
        if prev_text.endswith(curr_text[:length]):
            return curr_text[:length]
    return ""


_ABBREVS = (
    r"Dr", r"Mr", r"Mrs", r"Ms", r"Prof", r"Sr", r"Jr", r"St", r"vs", r"etc",
    r"Fig", r"Eq", r"No", r"Vol", r"Inc", r"Ltd", r"Corp", r"e\.g", r"i\.e",
    r"U\.S", r"U\.K", r"Ph\.D", r"al",
)
_ABBREV_PATTERN = re.compile(r"\b(?:" + "|".join(_ABBREVS) + r")\.$", re.IGNORECASE)
_DECIMAL_PATTERN = re.compile(r"\d\.\d")


def split_sentences(text: str, min_length: int = 10, abbrev_safe: bool = True) -> list[str]:
    """Split text into sentences with optional abbreviation and decimal protection."""
    cleaned = re.sub(r"\s+", " ", text).strip()
    if not cleaned:
        return []

    if not abbrev_safe:
        raw = re.split(r"(?<=[.!?])\s+", cleaned)
    else:
        raw = []
        start = 0
        i = 0
        n = len(cleaned)
        while i < n:
            ch = cleaned[i]
            if ch in ".!?" and i + 1 < n and cleaned[i + 1].isspace():
                # Check decimal like 3.14
                if ch == "." and i > 0 and cleaned[i - 1].isdigit() and i + 1 < n and cleaned[i + 1].isdigit():
                    i += 1
                    continue
                # Check abbreviation ending at i
                segment_so_far = cleaned[start : i + 1]
                if ch == "." and _ABBREV_PATTERN.search(segment_so_far):
                    i += 1
                    continue
                # Check single-letter initial like "J. K."
                if ch == "." and i >= 1 and cleaned[i - 1].isalpha() and (i == 1 or not cleaned[i - 2].isalpha()):
                    i += 1
                    continue

                piece = cleaned[start : i + 1].strip()
                if piece:
                    raw.append(piece)
                j = i + 1
                while j < n and cleaned[j].isspace():
                    j += 1
                start = j
                i = j
                continue
            i += 1
        tail = cleaned[start:].strip()
        if tail:
            raw.append(tail)

    # Merge fragments shorter than min_length into the previous sentence
    merged: list[str] = []
    for s in raw:
        s = s.strip()
        if not s:
            continue
        if merged and len(s) < min_length:
            merged[-1] = f"{merged[-1]} {s}"
        else:
            merged.append(s)
    return merged


def finalize_chunks(
    raw_chunks: list[RawChunk],
    encoding_name: str = "cl100k_base",
    compute_overlap: bool = True,
) -> tuple[list[ChunkItem], ChunkMetrics]:
    """Convert RawChunk list to typed ChunkItem list and compute summary metrics."""
    items: list[ChunkItem] = []
    prev_text = ""
    total_overlap_tokens = 0
    total_tokens = 0

    for idx, rc in enumerate(raw_chunks):
        text = rc.text
        tok_count = count_tokens(text, encoding_name)
        total_tokens += tok_count

        overlap_str = ""
        if compute_overlap and idx > 0 and rc.role != "parent":
            if rc.overlap_text is not None:
                overlap_str = rc.overlap_text
            else:
                overlap_str = detect_suffix_prefix_overlap(prev_text, text)

        ov_tokens = count_tokens(overlap_str, encoding_name) if overlap_str else 0
        total_overlap_tokens += ov_tokens

        chunk_id = rc.id_override or f"chunk_{idx + 1:03d}"
        items.append(
            ChunkItem(
                id=chunk_id,
                index=idx,
                text=text,
                page=rc.page,
                char_count=len(text),
                token_count=tok_count,
                overlap_text=overlap_str,
                overlap_chars=len(overlap_str),
                overlap_tokens=ov_tokens,
                parent_id=rc.parent_id,
                heading=rc.heading,
                boundary_similarity=rc.boundary_similarity,
                role=rc.role,
            )
        )
        prev_text = text

    if not items:
        metrics = ChunkMetrics(
            total_chunks=0,
            total_tokens=0,
            avg_chunk_size=0.0,
            min_tokens=0,
            max_tokens=0,
            overlap_ratio=None,
        )
        return items, metrics

    token_counts = [c.token_count for c in items]
    overlap_ratio = (
        round(total_overlap_tokens / total_tokens, 4)
        if total_tokens > 0 and total_overlap_tokens > 0
        else 0.0
    )
    metrics = ChunkMetrics(
        total_chunks=len(items),
        total_tokens=total_tokens,
        avg_chunk_size=round(total_tokens / len(items), 1),
        min_tokens=min(token_counts),
        max_tokens=max(token_counts),
        overlap_ratio=overlap_ratio,
    )
    return items, metrics
