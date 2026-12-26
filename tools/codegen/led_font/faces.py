from __future__ import annotations

import json
from typing import Any

from . import SOURCE
from .errors import fail

FACES = (
    "regular_4x6",
    "bold_4x6",
    "regular_6x8",
    "bold_6x8",
    "capitals_3x5",
    "capitals_5x7",
)

MAXIMUM_WIDTH = 16
LATIN_LETTERS = 0x180 - 0xC0


def load_font() -> dict[str, Any]:
    if not SOURCE.exists():
        fail(f"missing source document {SOURCE.name}")
    try:
        document = json.loads(SOURCE.read_text(encoding="utf-8"))
    except json.JSONDecodeError as error:
        fail(f"{SOURCE.name} is not valid JSON: {error}")
    for key in ("latin", "faces"):
        if key not in document:
            fail(f"missing top-level key '{key}'")
    if len(document["latin"]) != LATIN_LETTERS or not document["latin"].isascii():
        fail(f"'latin' must name {LATIN_LETTERS} ASCII characters, one for each from U+00C0")
    for name in FACES:
        if name not in document["faces"]:
            fail(f"missing face '{name}'")
    for name, face in document["faces"].items():
        if name not in FACES:
            fail(f"unknown face '{name}'")
        for key in ("width", "height", "first", "last", "glyphs"):
            if key not in face:
                fail(f"face {name}: missing key '{key}'")
        if len(face["first"]) != 1 or len(face["last"]) != 1 or face["first"] > face["last"]:
            fail(f"face {name}: 'first' and 'last' must be single characters in order")
        if not 1 <= face["width"] <= MAXIMUM_WIDTH:
            fail(f"face {name}: width must be 1 to {MAXIMUM_WIDTH}, so a row fits two bytes")
        for glyph, rows in face["glyphs"].items():
            if len(glyph) != 1:
                fail(f"face {name}: '{glyph}' is not a single character")
            if not face["first"] <= glyph <= face["last"]:
                fail(f"face {name}: '{glyph}' is outside the declared range")
            if len(rows) != face["height"]:
                fail(f"face {name}: '{glyph}' has {len(rows)} rows, not {face['height']}")
            for row in rows:
                if len(row) != face["width"]:
                    fail(f"face {name}: '{glyph}' has a row of {len(row)}, not {face['width']}")
                if set(row) - {"#", " "}:
                    fail(f"face {name}: '{glyph}' uses something other than '#' and ' '")
    return document


def rows_of(document: dict[str, Any], name: str) -> list[int]:
    face = document["faces"][name]
    width = face["width"]
    blank = [" " * width] * face["height"]
    packed: list[int] = []
    for code in range(ord(face["first"]), ord(face["last"]) + 1):
        for row in face["glyphs"].get(chr(code), blank):
            bits = 0
            for column, cell in enumerate(row):
                if cell == "#":
                    bits |= 1 << (width - 1 - column)
            packed.append(bits)
    return packed


def glyph_count(document: dict[str, Any]) -> int:
    return sum(len(face["glyphs"]) for face in document["faces"].values())
