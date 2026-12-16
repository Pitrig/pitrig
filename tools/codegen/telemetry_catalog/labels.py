from __future__ import annotations

import json
from typing import Any

from . import SCHEMA_SOURCE
from .errors import fail

CODED_TYPES = ("int32", "uint32", "boolean")


def schema_limit(name: str, key: str = "value") -> int:
    limits = json.loads(SCHEMA_SOURCE.read_text(encoding="utf-8"))["limits"]
    return int(limits[name][key])


def validate_label_set(set_id: str, labels: Any, capacity: int, text_capacity: int) -> None:
    if not isinstance(labels, dict) or not 0 < len(labels) <= capacity:
        fail(f"label set {set_id} must name 1 to {capacity} codes")
    for code, text in labels.items():
        try:
            int(code)
        except ValueError:
            fail(f"label set {set_id} has a code that is not an integer: {code}")
        if not isinstance(text, str) or not 0 < len(text.encode("utf-8")) < text_capacity:
            fail(f"label set {set_id} gives code {code} a text that is empty or too long")


def validate_quantity(name: str, quantity: Any, fields: dict[str, dict[str, Any]], choices: int) -> None:
    if not isinstance(quantity, dict) or set(quantity) != {"unit", "field", "choices"}:
        fail(f"quantity {name} needs unit, field and choices")
    field = fields.get(quantity["field"])
    if field is None or field["type"] != "uint32":
        fail(f"quantity {name} needs a uint32 units field, not {quantity['field']}")
    options = quantity["choices"]
    if not isinstance(options, list) or not 0 < len(options) <= choices:
        fail(f"quantity {name} must offer 1 to {choices} choices")
    for option in options:
        if set(option) != {"scale", "offset"} or not all(
            isinstance(option[key], (int, float)) and not isinstance(option[key], bool)
            for key in ("scale", "offset")
        ):
            fail(f"quantity {name} has a choice that is not a scale and an offset")
    if not any(other["unit"] == quantity["unit"] for other in fields.values()):
        fail(f"quantity {name} converts {quantity['unit']}, which no field uses")


def validate_labels(document: dict[str, Any]) -> None:
    sets = document.get("label_sets", {})
    capacity = schema_limit("kMaximumFieldLabels")
    text_capacity = schema_limit("kFieldLabelCapacity")
    for set_id, labels in sets.items():
        validate_label_set(set_id, labels, capacity, text_capacity)
    fields = {field["name"]: field for field in document["_all"]}
    for field in fields.values():
        set_id = field.get("labels")
        if set_id is None:
            continue
        if set_id not in sets:
            fail(f"{field['name']} names the label set {set_id}, which the catalog lacks")
        if field["type"] not in CODED_TYPES:
            fail(f"{field['name']} has labels but is {field['type']}, not a code")
    choices = schema_limit("kMaximumUnitChoices")
    for name, quantity in document.get("quantities", {}).items():
        validate_quantity(name, quantity, fields, choices)
