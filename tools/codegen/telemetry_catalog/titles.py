from __future__ import annotations

from typing import Any

from .constants import MAXIMUM_TITLE_LENGTH
from .errors import fail


def validate_titles(fields: list[dict[str, Any]]) -> None:
    titles: dict[str, str] = {}
    for field in fields:
        name = field["name"]
        title = field.get("title", "")
        if not title:
            fail(f"field has no title; give it a short name for the field picker: {name}")
        if len(title) > MAXIMUM_TITLE_LENGTH:
            fail(f"title exceeds {MAXIMUM_TITLE_LENGTH} characters: {name}")
        if title in titles:
            fail(f"title {title!r} names both {titles[title]} and {name}")
        titles[title] = name
