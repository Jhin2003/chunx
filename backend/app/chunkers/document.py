from __future__ import annotations

import re
from ..schemas import ChunkItem, ChunkMetrics, ParsedDocument
from .recursive import DEFAULT_SEPARATORS, recursive_split_text
from .utils import RawChunk, as_bool, clamp_int, finalize_chunks, flatten_document, page_for_offset


_HEADING_RE = re.compile(r"^(#{1,6})\s+(.+?)\s*$")


def _split_markdown_sections(text: str, default_page: int) -> list[tuple[str | None, str, int]]:
    """Split text into (heading, body, page) sections on Markdown headings."""
    lines = text.split("\n")
    sections: list[tuple[str | None, str, int]] = []
    current_heading: str | None = None
    current_lines: list[str] = []

    for line in lines:
        m = _HEADING_RE.match(line.strip())
        if m:
            body = "\n".join(current_lines).strip()
            if body or current_heading:
                sections.append((current_heading, body, default_page))
            current_heading = line.strip()
            current_lines = []
        else:
            current_lines.append(line)

    tail = "\n".join(current_lines).strip()
    if tail or current_heading:
        sections.append((current_heading, tail, default_page))

    return sections


def chunk_document(doc: ParsedDocument, params: dict) -> tuple[list[ChunkItem], ChunkMetrics]:
    """
    Document-Based / Structure-Aware chunker.
    Settings:
      - split_level: 'pages' | 'markdown_headers' | 'paragraphs' (default 'markdown_headers')
      - use_max_section_size: bool (default True)
      - max_section_size: int chars (default 1200)
      - prepend_heading: bool (default True)
      - preserve_page_boundaries: bool (default True)
    """
    split_level = params.get("split_level", "markdown_headers")
    if split_level not in ("pages", "markdown_headers", "paragraphs"):
        split_level = "markdown_headers"
    use_max_section_size = as_bool(params.get("use_max_section_size"), True)
    max_section_size = clamp_int(params.get("max_section_size"), 1200, 100, 20000)
    prepend_heading = as_bool(params.get("prepend_heading"), True)
    preserve_page_boundaries = as_bool(params.get("preserve_page_boundaries"), True)

    raw_sections: list[tuple[str | None, str, int]] = []

    if split_level == "pages":
        for p in doc.pages:
            text = p.text.strip()
            if text:
                raw_sections.append((f"Page {p.page}", text, p.page))
    elif split_level == "markdown_headers":
        if preserve_page_boundaries:
            for p in doc.pages:
                secs = _split_markdown_sections(p.text, p.page)
                for h, body, pg in secs:
                    if body or h:
                        raw_sections.append((h, body, pg))
        else:
            full_text, spans = flatten_document(doc)
            secs = _split_markdown_sections(full_text, 1)
            cursor = 0
            for h, body, _ in secs:
                probe = h or body[:32]
                pos = full_text.find(probe, cursor)
                pg = page_for_offset(pos if pos != -1 else cursor, spans)
                if pos != -1:
                    cursor = pos + len(probe)
                raw_sections.append((h, body, pg))
    else:
        # paragraphs
        if preserve_page_boundaries:
            for p in doc.pages:
                active_heading: str | None = None
                for para in re.split(r"\n\s*\n", p.text.strip()):
                    para = para.strip()
                    if not para:
                        continue
                    if _HEADING_RE.match(para.splitlines()[0].strip()):
                        active_heading = para.splitlines()[0].strip()
                    raw_sections.append((active_heading, para, p.page))
        else:
            full_text, spans = flatten_document(doc)
            cursor = 0
            active_heading = None
            for para in re.split(r"\n\s*\n", full_text.strip()):
                para = para.strip()
                if not para:
                    continue
                if _HEADING_RE.match(para.splitlines()[0].strip()):
                    active_heading = para.splitlines()[0].strip()
                pos = full_text.find(para[:32], cursor)
                pg = page_for_offset(pos if pos != -1 else cursor, spans)
                if pos != -1:
                    cursor = pos + len(para)
                raw_sections.append((active_heading, para, pg))

    raw_chunks: list[RawChunk] = []
    for heading, body, page in raw_sections:
        if split_level == "pages":
            combined = f"[{heading}]\n{body}" if prepend_heading and heading else body
        elif split_level == "markdown_headers":
            if heading and body:
                combined = f"{heading}\n\n{body}" if prepend_heading else body
            else:
                combined = heading or body
        else:
            if prepend_heading and heading and not body.startswith(heading):
                combined = f"{heading}\n\n{body}"
            else:
                combined = body

        combined = combined.strip()
        if not combined:
            continue

        clean_heading = heading.lstrip("# ").strip() if heading else None

        if use_max_section_size and len(combined) > max_section_size:
            sub_pieces = recursive_split_text(
                combined,
                chunk_size=max_section_size,
                chunk_overlap=min(80, max_section_size // 5),
                separators=DEFAULT_SEPARATORS,
                keep_separator="none",
            )
            for idx, sub in enumerate(sub_pieces):
                if idx > 0 and prepend_heading and heading and not sub.startswith(heading):
                    sub = f"{heading}\n\n{sub}"
                raw_chunks.append(RawChunk(text=sub, page=page, heading=clean_heading))
        else:
            raw_chunks.append(RawChunk(text=combined, page=page, heading=clean_heading))

    return finalize_chunks(raw_chunks, compute_overlap=False)
