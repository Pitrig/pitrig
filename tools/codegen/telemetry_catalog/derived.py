from __future__ import annotations

from typing import Any

from .errors import fail

MAXIMUM_BIT = 32
MAXIMUM_COLUMN = 15
COLUMN_TYPES = ("text", "uint32", "int32")


def validate_derived(derived: list[dict[str, Any]], sent: list[dict[str, Any]]) -> None:
    sources = {field["name"]: field for field in sent}
    for field in derived:
        rule = field["derived"]
        name = field["name"]
        source = sources.get(rule.get("from"))
        if source is None:
            fail(f"derived field {name} reads a field that is not sent: {rule.get('from')}")
        if set(rule) == {"from", "bit"}:
            if source["type"] != "uint32" or field["type"] != "boolean":
                fail(f"derived bit {name} needs a uint32 source and a boolean type")
            if not isinstance(rule["bit"], int) or not 1 <= rule["bit"] <= MAXIMUM_BIT:
                fail(f"derived bit {name} must be 1 to {MAXIMUM_BIT}")
        elif set(rule) == {"from", "column"}:
            if source["type"] != "text" or field["type"] not in COLUMN_TYPES:
                fail(f"derived column {name} needs a text source and a text or integer type")
            if not isinstance(rule["column"], int) or not 0 <= rule["column"] <= MAXIMUM_COLUMN:
                fail(f"derived column {name} must be 0 to {MAXIMUM_COLUMN}")
        else:
            fail(f"derived field {name} needs from with bit or column")


def derived_kind(field: dict[str, Any]) -> tuple[str, int]:
    rule = field["derived"]
    return ("bit", rule["bit"]) if "bit" in rule else ("column", rule["column"])
