from __future__ import annotations

from functools import lru_cache
import tiktoken


@lru_cache(maxsize=4)
def get_encoding(name: str = "cl100k_base") -> tiktoken.Encoding:
    """Return a cached tiktoken Encoding instance."""
    valid_name = name if name in ("cl100k_base", "o200k_base") else "cl100k_base"
    return tiktoken.get_encoding(valid_name)


def count_tokens(text: str, encoding_name: str = "cl100k_base") -> int:
    """Count exact tokens for text using tiktoken."""
    if not text:
        return 0
    return len(get_encoding(encoding_name).encode(text, disallowed_special=()))
