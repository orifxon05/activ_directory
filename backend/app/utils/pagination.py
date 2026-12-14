"""Pagination helpers for in-memory and database listings."""

from __future__ import annotations

import math
from typing import TypeVar

T = TypeVar("T")


def paginate(items: list[T], *, page: int, page_size: int) -> tuple[list[T], int, int, int]:
    """Return a page slice plus total, safe page, and total pages."""
    total = len(items)
    total_pages = max(1, math.ceil(total / page_size)) if total else 1
    safe_page = min(max(1, page), total_pages)
    start = (safe_page - 1) * page_size
    return items[start : start + page_size], total, safe_page, total_pages
