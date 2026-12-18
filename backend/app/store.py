from __future__ import annotations

from collections import OrderedDict
import threading

from .pdf_parser import build_sample_document
from .schemas import ParsedDocument


class DocumentStore:
    """In-memory bounded LRU store for parsed documents plus permanent sample doc."""

    def __init__(self, max_docs: int = 20) -> None:
        self._max_docs = max_docs
        self._lock = threading.Lock()
        self._sample: ParsedDocument = build_sample_document()
        self._docs: OrderedDict[str, ParsedDocument] = OrderedDict()

    def get_sample(self) -> ParsedDocument:
        return self._sample

    def put(self, doc: ParsedDocument) -> None:
        with self._lock:
            self._docs[doc.doc_id] = doc
            self._docs.move_to_end(doc.doc_id)
            while len(self._docs) > self._max_docs:
                self._docs.popitem(last=False)

    def get(self, doc_id: str) -> ParsedDocument | None:
        if doc_id == "sample":
            return self._sample
        with self._lock:
            doc = self._docs.get(doc_id)
            if doc is not None:
                self._docs.move_to_end(doc_id)
            return doc


document_store = DocumentStore(max_docs=20)
