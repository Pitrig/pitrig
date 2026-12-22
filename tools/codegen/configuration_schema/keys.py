from __future__ import annotations

from typing import Any

from ..common import unknown_keys
from .errors import fail

ROOT_KEYS = {
    "schema_version",
    "description",
    "documents",
    "limits",
    "constants",
    "external_types",
    "enums",
    "structs",
    "validation_errors",
}
ENTRY_KEYS = {
    "documents": {"sections", "max_payload", "reboot_required", "doc"},
    "limits": {"value", "host_value", "doc"},
    "constants": {"value", "cpp_type", "doc"},
    "external_types": {"cpp", "cpp_header", "typescript", "keys", "doc"},
    "enums": {"json_values", "default", "doc"},
    "structs": {"fields", "serialized", "widget_type", "json_kind", "host_only", "root", "doc"},
}
FIELD_KEYS = {
    "name",
    "kind",
    "json",
    "doc",
    "default",
    "minimum",
    "maximum",
    "zero_means_off",
    "capacity",
    "count_field",
    "enum",
    "struct",
    "external",
    "required",
    "serialized",
    "host_only",
    "flatten",
    "inline",
    "json_variants",
    "pixel",
    "pixel_at_least_one",
}
VALIDATION_ERROR_KEYS = {"name", "doc"}


def reject_unknown(where: str, body: dict[str, Any], allowed: set[str]) -> None:
    extra = unknown_keys(body, allowed)
    if extra:
        fail(f"{where}: unknown key {extra}")


def validate_keys(document: dict[str, Any]) -> None:
    reject_unknown("top level", document, ROOT_KEYS)
    for section, allowed in ENTRY_KEYS.items():
        for name, body in document.get(section, {}).items():
            reject_unknown(f"{section} {name}", body, allowed)
    for name, body in document["structs"].items():
        for field in body.get("fields", []):
            reject_unknown(f"{name}.{field.get('name')}", field, FIELD_KEYS)
    for error in document["validation_errors"]:
        reject_unknown(f"validation error {error.get('name')}", error, VALIDATION_ERROR_KEYS)
