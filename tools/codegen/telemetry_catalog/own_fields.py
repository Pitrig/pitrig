from __future__ import annotations

import json
from typing import Any

from .constants import VALID_TYPES
from .errors import fail
from .released import load_released


def validate_own_fields(document: dict[str, Any], v1_document: dict[str, Any]) -> None:
    own = document["own_fields"]
    types, marks = own["types"], own["marks"]
    if any(len(letter) != 1 for letter in types) or not set(types.values()) <= VALID_TYPES:
        fail("own_fields types must give one letter a field type")
    if len(set(marks)) != len(marks) or not marks.isalnum() or not marks.isascii():
        fail("own_fields marks must be different letters and digits")
    catalog = {field["wire_id"] for field in [*document["_all"], *v1_document["_all"]]}
    for identifier in sorted(catalog | set(load_released())):
        if len(identifier) == 2 and identifier[0] in types:
            fail(f"wire id {identifier} belongs to the fields an author makes (ADR 0055)")


def own_fields_typescript(document: dict[str, Any]) -> str:
    own = document["own_fields"]
    types = json.dumps(own["types"], separators=(",", ":"))
    return (
        f"export const OWN_FIELD_TYPES: Readonly<Record<string, TelemetryValueType>> = {types}\n\n"
        f"export const OWN_FIELD_MARKS = '{own['marks']}'\n"
    )


def own_fields_csharp(document: dict[str, Any]) -> str:
    own = document["own_fields"]
    letters = "".join(
        f"        public const char OwnField{kind[:1].upper()}{kind[1:]} = '{letter}';\n\n"
        for letter, kind in own["types"].items()
    )
    return (
        letters
        + f"        public const string OwnFieldLetters = \"{''.join(own['types'])}\";\n\n"
        + f"        public const string OwnFieldMarks = \"{own['marks']}\";\n\n"
    )


def own_fields_markdown(document: dict[str, Any]) -> str:
    kinds = ", ".join(f"`{letter}` `{kind}`" for letter, kind in document["own_fields"]["types"].items())
    return (
        f"An id of two characters that starts with one of these letters belongs to a field an author made, "
        f"never to the catalog ([ADR 0055](adr/0055-own-fields-from-simhub.md)): {kinds}."
    )
