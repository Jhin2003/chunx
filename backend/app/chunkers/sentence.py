from __future__ import annotations

from ..schemas import ChunkItem, ChunkMetrics, ParsedDocument
from .utils import RawChunk, as_bool, clamp_int, finalize_chunks, split_sentences


def chunk_sentence(doc: ParsedDocument, params: dict) -> tuple[list[ChunkItem], ChunkMetrics]:
    """
    Sentence-Based chunker.
    Settings:
      - sentences_per_chunk: int (default 3)
      - sentence_overlap: int (default 1)
      - use_max_chars: bool (default False)
      - max_chars: int (default 1000)
      - min_sentence_length: int (default 15)
      - abbrev_safe: bool (default True)
    """
    sentences_per_chunk = clamp_int(params.get("sentences_per_chunk"), 3, 1, 50)
    sentence_overlap = clamp_int(params.get("sentence_overlap"), 1, 0, max(0, sentences_per_chunk - 1))
    use_max_chars = as_bool(params.get("use_max_chars"), False)
    max_chars = clamp_int(params.get("max_chars"), 1000, 100, 20000)
    min_sentence_length = clamp_int(params.get("min_sentence_length"), 15, 1, 200)
    abbrev_safe = as_bool(params.get("abbrev_safe"), True)

    sent_pages: list[tuple[str, int]] = []
    for p in doc.pages:
        for s in split_sentences(p.text, min_length=min_sentence_length, abbrev_safe=abbrev_safe):
            sent_pages.append((s, p.page))

    if not sent_pages:
        return finalize_chunks([])

    raw_chunks: list[RawChunk] = []
    n = len(sent_pages)
    i = 0
    while i < n:
        chosen: list[tuple[str, int]] = []
        char_len = 0
        j = i
        while j < n and len(chosen) < sentences_per_chunk:
            s_text, s_page = sent_pages[j]
            added = len(s_text) + (1 if chosen else 0)
            if use_max_chars and chosen and char_len + added > max_chars:
                break
            chosen.append((s_text, s_page))
            char_len += added
            j += 1

        if not chosen:
            chosen.append(sent_pages[i])
            j = i + 1

        text = " ".join(s for s, _ in chosen)
        raw_chunks.append(RawChunk(text=text, page=chosen[0][1]))

        if j >= n:
            break
        # Advance by at least 1 sentence; step back by sentence_overlap
        next_i = max(i + 1, j - min(sentence_overlap, len(chosen) - 1))
        i = next_i

    return finalize_chunks(raw_chunks)
