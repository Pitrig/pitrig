from __future__ import annotations

import json
from typing import Any, Iterator

from .model import bound, json_key, range_roots, serialized_fields, struct_order
from .scalars import SCALAR_RANGES


def leaves(
    document: dict[str, Any], struct_name: str, path: str = ""
) -> Iterator[tuple[str, dict[str, Any]]]:
    for field in serialized_fields(document["structs"][struct_name]):
        if field["kind"] == "struct":
            child = path if field.get("flatten") else f"{path}{json_key(field)}."
            yield from leaves(document, field["struct"], child)
        else:
            yield f"{path}{json_key(field)}", field


def range_entry(document: dict[str, Any], path: str, field: dict[str, Any]) -> str | None:
    if field["kind"] not in SCALAR_RANGES:
        return None
    low, high = SCALAR_RANGES[field["kind"]]
    minimum = bound(field, "minimum", document)
    maximum = bound(field, "maximum", document)
    parts = [
        f"key: '{path}'",
        f"minimum: {minimum[1] if minimum else low}",
        f"maximum: {maximum[1] if maximum else high}",
    ]
    if field.get("zero_means_off"):
        parts.append("zeroMeansOff: true")
    return "{ " + ", ".join(parts) + " }"


def bounded(field: dict[str, Any]) -> bool:
    return "minimum" in field or "maximum" in field


def range_owners(document: dict[str, Any]) -> list[str]:
    roots = range_roots(document)
    extra = [
        name
        for name in struct_order(document)
        if name not in roots and any(bounded(field) for _, field in leaves(document, name))
    ]
    return roots + extra


def generate_field_ranges(document: dict[str, Any]) -> list[str]:
    lines = [
        "export interface FieldRange {",
        "  readonly key: string",
        "  readonly minimum: number",
        "  readonly maximum: number",
        "  readonly zeroMeansOff?: boolean",
        "}",
        "",
        "export const FIELD_RANGES: Record<string, readonly FieldRange[]> = {",
    ]
    for name in range_owners(document):
        key = document["structs"][name].get("widget_type") or name
        rendered = [
            entry
            for path, field in leaves(document, name)
            if (entry := range_entry(document, path, field)) is not None
        ]
        lines.append(f"  {key}: [{', '.join(rendered)}],")
    lines.extend(["}", ""])
    return lines


def default_value(field: dict[str, Any], document: dict[str, Any]) -> str | None:
    if "default" not in field or field["kind"] in ("struct", "array", "external", "color", "optional_color"):
        return None
    value = field["default"]
    if isinstance(value, str) and value in document["limits"]:
        value = document["limits"][value]["value"]
    if isinstance(value, str):
        return f"'{value}'"
    return json.dumps(value)


def generate_widget_defaults(document: dict[str, Any]) -> list[str]:
    lines = ["export const WIDGET_DEFAULTS = {"]
    for name in struct_order(document):
        body = document["structs"][name]
        if not body.get("widget_type"):
            continue
        rendered = [
            f"{json_key(field)}: {value}"
            for field in serialized_fields(body)
            if (value := default_value(field, document)) is not None
        ]
        inner = f" {', '.join(rendered)} " if rendered else ""
        lines.append(f"  {body['widget_type']}: {{{inner}}},")
    lines.extend(["} as const", ""])
    return lines


def generate_pixel_fields(document: dict[str, Any]) -> list[str]:
    lines = [
        "export interface PixelField {",
        "  readonly path: string",
        "  readonly kind: 'int16' | 'int32' | 'uint16'",
        "  readonly axis?: 'x' | 'y'",
        "  readonly floorWhenPositive?: boolean",
        "}",
        "",
        "export const PIXEL_FIELDS: Record<string, readonly PixelField[]> = {",
    ]
    for name in struct_order(document):
        body = document["structs"][name]
        if not body.get("widget_type"):
            continue
        rendered = []
        for path, field in leaves(document, name):
            if "pixel" not in field:
                continue
            parts = [f"path: '{path}'", f"kind: '{field['kind']}'"]
            if field["pixel"] != "length":
                parts.append(f"axis: '{field['pixel']}'")
            if field.get("pixel_at_least_one"):
                parts.append("floorWhenPositive: true")
            rendered.append("{ " + ", ".join(parts) + " }")
        lines.append(f"  {body['widget_type']}: [{', '.join(rendered)}],")
    lines.extend(["}", ""])
    return lines


def generate_typescript_fields(document: dict[str, Any]) -> list[str]:
    return (
        generate_field_ranges(document)
        + generate_widget_defaults(document)
        + generate_pixel_fields(document)
    )
