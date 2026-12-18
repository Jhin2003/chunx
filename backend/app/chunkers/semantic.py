from __future__ import annotations

import numpy as np
from ..embeddings import get_or_compute_window_embeddings
from ..schemas import ChunkItem, ChunkMetrics, ParsedDocument
from .utils import RawChunk, as_bool, clamp_float, clamp_int, finalize_chunks, split_sentences


def chunk_semantic(doc: ParsedDocument, params: dict) -> tuple[list[ChunkItem], ChunkMetrics]:
    """
    Semantic chunker powered by local all-MiniLM-L6-v2 embeddings.
    Settings:
      - breakpoint_mode: 'percentile' | 'threshold' | 'std_dev' (default 'percentile')
      - sensitivity: float
          * percentile: 5..50 (default 25 -> lowest 25% similarity drops)
          * threshold: 0.15..0.85 (default 0.45 -> split when similarity < threshold)
          * std_dev: 0.5..3.0 (default 1.0 -> split when sim < mean - k * std)
      - buffer_size: int 1..3 (default 1)
      - min_chunk_size: int chars (default 120)
      - max_chunk_size: int chars (default 1500)
      - show_boundary_similarity: bool (default True)
    """
    breakpoint_mode = params.get("breakpoint_mode", "percentile")
    if breakpoint_mode not in ("percentile", "threshold", "std_dev"):
        breakpoint_mode = "percentile"

    if breakpoint_mode == "percentile":
        sensitivity = clamp_float(params.get("sensitivity"), 25.0, 5.0, 50.0)
    elif breakpoint_mode == "threshold":
        sensitivity = clamp_float(params.get("sensitivity"), 0.45, 0.15, 0.85)
    else:
        sensitivity = clamp_float(params.get("sensitivity"), 1.0, 0.5, 3.0)

    buffer_size = clamp_int(params.get("buffer_size"), 1, 1, 3)
    min_chunk_size = clamp_int(params.get("min_chunk_size"), 120, 20, 5000)
    max_chunk_size = clamp_int(params.get("max_chunk_size"), 1500, max(min_chunk_size, 100), 20000)
    show_boundary_similarity = as_bool(params.get("show_boundary_similarity"), True)

    sent_pages: list[tuple[str, int]] = []
    for p in doc.pages:
        for s in split_sentences(p.text, min_length=12, abbrev_safe=True):
            sent_pages.append((s, p.page))

    if not sent_pages:
        return finalize_chunks([], compute_overlap=False)

    if len(sent_pages) == 1:
        return finalize_chunks(
            [RawChunk(text=sent_pages[0][0], page=sent_pages[0][1])],
            compute_overlap=False,
        )

    _, embeddings = get_or_compute_window_embeddings(
        doc_id=doc.doc_id,
        sentences_with_pages=sent_pages,
        buffer_size=buffer_size,
        abbrev_safe=True,
    )

    # Embeddings are L2-normalized, so dot product == cosine similarity
    similarities = np.sum(embeddings[:-1] * embeddings[1:], axis=1)

    if breakpoint_mode == "percentile":
        cutoff = float(np.percentile(similarities, sensitivity))
        is_break = [float(sim) <= cutoff for sim in similarities]
    elif breakpoint_mode == "threshold":
        is_break = [float(sim) < sensitivity for sim in similarities]
    else:
        mean_sim = float(np.mean(similarities))
        std_sim = float(np.std(similarities))
        cutoff = mean_sim - sensitivity * std_sim
        is_break = [float(sim) < cutoff for sim in similarities]

    raw_chunks: list[RawChunk] = []
    current_sents: list[tuple[str, int]] = [sent_pages[0]]
    pending_boundary_sim: float | None = None

    for idx in range(1, len(sent_pages)):
        sim_val = round(float(similarities[idx - 1]), 3)
        next_sent = sent_pages[idx]
        curr_text = " ".join(s for s, _ in current_sents)
        projected_len = len(curr_text) + 1 + len(next_sent[0])

        should_split = False
        if projected_len > max_chunk_size and len(curr_text) >= min_chunk_size:
            should_split = True
        elif is_break[idx - 1] and len(curr_text) >= min_chunk_size:
            should_split = True

        if should_split:
            raw_chunks.append(
                RawChunk(
                    text=curr_text,
                    page=current_sents[0][1],
                    boundary_similarity=pending_boundary_sim if show_boundary_similarity else None,
                )
            )
            current_sents = [next_sent]
            pending_boundary_sim = sim_val
        else:
            current_sents.append(next_sent)

    if current_sents:
        curr_text = " ".join(s for s, _ in current_sents)
        # If final trailing chunk is tiny and we can merge into previous without exceeding max_chunk_size
        if (
            raw_chunks
            and len(curr_text) < min_chunk_size
            and len(raw_chunks[-1].text) + 1 + len(curr_text) <= max_chunk_size
        ):
            raw_chunks[-1].text = f"{raw_chunks[-1].text} {curr_text}"
        else:
            raw_chunks.append(
                RawChunk(
                    text=curr_text,
                    page=current_sents[0][1],
                    boundary_similarity=pending_boundary_sim if show_boundary_similarity else None,
                )
            )

    return finalize_chunks(raw_chunks, compute_overlap=False)
