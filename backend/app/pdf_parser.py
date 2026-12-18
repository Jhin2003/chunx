from __future__ import annotations

import re
import uuid
import pymupdf

try:
    import pymupdf4llm
except ImportError:  # pragma: no cover - fallback if bundled differently
    pymupdf4llm = None

from .schemas import PageContent, ParsedDocument
from .tokenizer import count_tokens


class UnextractablePDFError(ValueError):
    """Raised when an uploaded PDF contains no selectable text layer."""


SAMPLE_DOCUMENT_PAGES: list[str] = [
    (
        "# Retrieval-Augmented Generation: Chunking Fundamentals\n\n"
        "Retrieval-Augmented Generation (RAG) grounds large language model responses in external "
        "knowledge bases rather than relying solely on parametric weights. Before an embedding model "
        "can index a corpus, long documents must be segmented into smaller, semantically coherent units "
        "called chunks.\n\n"
        "## Why Chunk Size Matters\n\n"
        "Choosing a chunk size is a direct trade-off between retrieval precision and contextual completeness. "
        "Small chunks (100–250 tokens) isolate specific facts and reduce embedding dilution, making vector "
        "search sharper. However, tiny fragments often strip away pronouns, headings, and surrounding caveats.\n\n"
        "- **Too small:** Loses surrounding context, breaks multi-step instructions, and increases index overhead.\n"
        "- **Too large:** Mixes unrelated topics into one vector, diluting cosine similarity scores.\n"
        "- **No overlap:** Risks severing key clauses right across an arbitrary boundary."
    ),
    (
        "# Tokenization, Overlap, and Structure\n\n"
        "Most production vector pipelines measure chunk budgets in tokens rather than raw characters. "
        "Using `tiktoken` (`cl100k_base` or `o200k_base`) ensures that a 512-token chunk actually fits "
        "within the embedding model's context window. For example, `all-MiniLM-L6-v2` truncates inputs "
        "beyond 256 word-pieces, silently discarding trailing sentences.\n\n"
        "## Preserving Document Hierarchy\n\n"
        "Technical manuals, legal contracts, and API specifications already encode logical boundaries "
        "through Markdown headings, numbered lists, and page breaks. Structure-aware chunkers respect "
        "these boundaries first and only fall back to recursive character splitting when a single section "
        "exceeds the maximum token budget.\n\n"
        "1. Split on top-level headings (`#`, `##`) to keep sections self-contained.\n"
        "2. Attach parent headings to child chunks so retrieved snippets retain their topic.\n"
        "3. Apply a sliding overlap (10–20%) when continuity across boundaries is critical."
    ),
    (
        "# Semantic Splitting with Local Embeddings\n\n"
        "Fixed-size and recursive splitters rely purely on surface formatting. When an author shifts "
        "from explaining database indexing to discussing distributed consensus without inserting a heading, "
        "character-based splitters remain blind to the topic change.\n\n"
        "## Detecting Topic Shifts via Cosine Similarity\n\n"
        "Semantic chunking embeds sliding windows of adjacent sentences using a lightweight encoder such as "
        "`sentence-transformers/all-MiniLM-L6-v2`. By comparing the normalized dot product between consecutive "
        "windows, the algorithm spots sharp drops in cosine similarity and places boundaries where the "
        "underlying meaning shifts.\n\n"
        "Meanwhile, in high-throughput ingestion pipelines, hierarchical parent–child indexing pairs small "
        "child chunks (for high-precision vector matching) with larger parent passages (for rich LLM generation). "
        "Evaluating multiple strategies side-by-side on real documents helps teams tune retrieval quality "
        "before deploying to production."
    ),
]


def build_sample_document() -> ParsedDocument:
    """Create the built-in 3-page sample document."""
    pages = [
        PageContent(page=idx + 1, text=text)
        for idx, text in enumerate(SAMPLE_DOCUMENT_PAGES)
    ]
    full_text = "\n\n".join(p.text for p in pages)
    return ParsedDocument(
        doc_id="sample",
        filename="sample_rag_guide.md",
        page_count=len(pages),
        total_chars=len(full_text),
        total_tokens=count_tokens(full_text),
        pages=pages,
    )


def _extract_pdf_pages(raw_bytes: bytes) -> list[PageContent]:
    doc = pymupdf.open(stream=raw_bytes, filetype="pdf")
    try:
        if doc.page_count == 0:
            raise UnextractablePDFError(
                "This PDF has 0 pages and contains no extractable text."
            )

        markdown_by_page: dict[int, str] = {}
        if pymupdf4llm is not None:
            try:
                md_chunks = pymupdf4llm.to_markdown(doc, page_chunks=True)
                for idx, item in enumerate(md_chunks):
                    if isinstance(item, dict):
                        meta = item.get("metadata") or {}
                        page_num = int(meta.get("page", idx + 1))
                        # pymupdf4llm metadata.page is 1-based in recent versions, 0-based in older
                        if page_num == 0 and idx == 0:
                            page_num = 1
                        text = (item.get("text") or "").strip()
                        if text:
                            markdown_by_page[page_num] = text
            except Exception:
                markdown_by_page = {}

        pages: list[PageContent] = []
        for idx in range(doc.page_count):
            page_num = idx + 1
            text = markdown_by_page.get(page_num, "").strip()
            if not text:
                text = doc[idx].get_text("text").strip()
            if text:
                pages.append(PageContent(page=page_num, text=text))

        if not pages:
            raise UnextractablePDFError(
                "This PDF has no selectable text layer (it appears to be scanned or image-only) and requires OCR."
            )
        return pages
    finally:
        doc.close()


def _extract_text_pages(raw_bytes: bytes) -> list[PageContent]:
    try:
        decoded = raw_bytes.decode("utf-8")
    except UnicodeDecodeError:
        decoded = raw_bytes.decode("utf-8", errors="replace")

    cleaned = decoded.replace("\r\n", "\n").strip()
    if not cleaned:
        raise ValueError("The uploaded file is empty.")

    # Respect explicit form-feed page breaks if present; otherwise treat as page 1
    if "\f" in cleaned:
        parts = [p.strip() for p in cleaned.split("\f") if p.strip()]
    else:
        parts = [cleaned]

    return [PageContent(page=i + 1, text=part) for i, part in enumerate(parts)]


def parse_uploaded_file(filename: str, raw_bytes: bytes) -> ParsedDocument:
    """Parse an uploaded .pdf, .txt, or .md file into a ParsedDocument."""
    lower = filename.lower()
    if lower.endswith(".pdf"):
        pages = _extract_pdf_pages(raw_bytes)
    elif lower.endswith(".txt") or lower.endswith(".md"):
        pages = _extract_text_pages(raw_bytes)
    else:
        raise ValueError("Unsupported file type. Please upload a .pdf, .txt, or .md file.")

    full_text = "\n\n".join(p.text for p in pages)
    doc_id = f"doc_{uuid.uuid4().hex[:12]}"
    return ParsedDocument(
        doc_id=doc_id,
        filename=filename,
        page_count=len(pages),
        total_chars=len(full_text),
        total_tokens=count_tokens(full_text),
        pages=pages,
    )
