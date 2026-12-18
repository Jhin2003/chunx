from __future__ import annotations

from ..schemas import ChunkItem, ChunkMetrics, ParsedDocument
from .recursive import DEFAULT_SEPARATORS, recursive_split_text
from .utils import RawChunk, clamp_int, finalize_chunks, flatten_document, page_for_offset


def chunk_hierarchical(doc: ParsedDocument, params: dict) -> tuple[list[ChunkItem], ChunkMetrics]:
    """
    Hierarchical Parent-Child chunker.
    Settings:
      - parent_chunk_size: int chars (default 1200)
      - parent_overlap: int chars (default 120)
      - child_chunk_size: int chars (default 350)
      - child_overlap: int chars (default 50)
      - display_mode: 'nested' | 'children_only' (default 'nested')
    """
    parent_size = clamp_int(params.get("parent_chunk_size"), 1200, 100, 20000)
    parent_overlap = clamp_int(params.get("parent_overlap"), 120, 0, max(0, parent_size - 1))
    child_size = clamp_int(params.get("child_chunk_size"), 350, 30, parent_size)
    child_overlap = clamp_int(params.get("child_overlap"), 50, 0, max(0, child_size - 1))
    display_mode = params.get("display_mode", "nested")
    if display_mode not in ("nested", "children_only"):
        display_mode = "nested"

    full_text, spans = flatten_document(doc)
    if not full_text.strip():
        return finalize_chunks([])

    parent_texts = recursive_split_text(
        full_text, parent_size, parent_overlap, DEFAULT_SEPARATORS, "none"
    )

    raw_chunks: list[RawChunk] = []
    search_cursor = 0
    child_counter = 0

    for p_idx, p_text in enumerate(parent_texts):
        pos = full_text.find(p_text[:32], max(0, search_cursor - parent_overlap - 20))
        if pos == -1:
            pos = search_cursor
        else:
            search_cursor = pos + len(p_text)
        p_page = page_for_offset(pos, spans)
        parent_id = f"parent_{p_idx + 1:03d}"

        if display_mode == "nested":
            raw_chunks.append(
                RawChunk(
                    text=p_text,
                    page=p_page,
                    role="parent",
                    id_override=parent_id,
                )
            )

        child_texts = recursive_split_text(
            p_text, child_size, child_overlap, DEFAULT_SEPARATORS, "none"
        )
        child_cursor = 0
        for c_text in child_texts:
            child_counter += 1
            c_pos_in_parent = p_text.find(c_text[:24], max(0, child_cursor - child_overlap - 10))
            if c_pos_in_parent == -1:
                c_pos_in_parent = child_cursor
            else:
                child_cursor = c_pos_in_parent + len(c_text)
            c_page = page_for_offset(pos + c_pos_in_parent, spans)
            raw_chunks.append(
                RawChunk(
                    text=c_text,
                    page=c_page,
                    parent_id=parent_id,
                    role="child",
                    id_override=f"child_{child_counter:03d}",
                )
            )

    return finalize_chunks(raw_chunks, compute_overlap=True)
