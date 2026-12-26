from __future__ import annotations

import json
from typing import Any, Iterator

from .model import bound, json_key, range_roots, screaming, serialized_fields, struct_order
from .scalars import SCALAR_RANGES

INTEGER_KINDS = ("int", "int16", "int32", "uint8", "uint16", "uint32")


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


def pixel_entry(document: dict[str, Any], path: str, field: dict[str, Any], origin: str) -> str:
    parts = [f"path: '{path}'", f"kind: '{field['kind']}'"]
    if field["pixel"] != "length":
        parts.append(f"axis: '{field['pixel']}'")
    if field.get("pixel_at_least_one"):
        parts.append("floorWhenPositive: true")
    if (value := default_value(field, document)) not in (None, "0"):
        parts.append(f"default: {value}")
    return "{ " + ", ".join(parts) + origin + " }"


def pixel_entries(document: dict[str, Any], struct_name: str) -> Iterator[str]:
    for path, field in leaves(document, struct_name):
        if "pixel" in field:
            yield pixel_entry(document, path, field, "")
        elif field["kind"] == "array" and field.get("struct") in document["structs"]:
            origin = f", list: '{path}', owner: '{field['struct']}'"
            for key, item in leaves(document, field["struct"]):
                if "pixel" in item:
                    yield pixel_entry(document, key, item, origin)


def generate_pixel_fields(document: dict[str, Any]) -> list[str]:
    lines = [
        "export interface PixelField {",
        "  readonly path: string",
        "  readonly kind: 'int16' | 'int32' | 'uint16'",
        "  readonly axis?: 'x' | 'y'",
        "  readonly floorWhenPositive?: boolean",
        "  readonly default?: number",
        "  readonly list?: string",
        "  readonly owner?: string",
        "}",
        "",
        "export const PIXEL_FIELDS: Record<string, readonly PixelField[]> = {",
    ]
    for name in struct_order(document):
        body = document["structs"][name]
        if not body.get("widget_type"):
            continue
        lines.append(f"  {body['widget_type']}: [{', '.join(pixel_entries(document, name))}],")
    lines.extend(["}", ""])
    return lines


def limit_value(document: dict[str, Any], raw: Any) -> int:
    if isinstance(raw, str):
        limit = document["limits"][raw]
        return limit.get("host_value", limit["value"])
    return int(raw)


def shape_parts(document: dict[str, Any], field: dict[str, Any]) -> list[str] | None:
    kind = field["kind"]
    if kind == "bool":
        return ["kind: 'boolean'"]
    if kind in INTEGER_KINDS:
        low, high = SCALAR_RANGES.get(kind, SCALAR_RANGES["int32"])
        minimum = bound(field, "minimum", document)
        maximum = bound(field, "maximum", document)
        parts = [
            "kind: 'integer'",
            f"minimum: {minimum[1] if minimum else low}",
            f"maximum: {maximum[1] if maximum else high}",
        ]
        return parts + (["zeroMeansOff: true"] if field.get("zero_means_off") else [])
    if kind == "float":
        return ["kind: 'real'"]
    if kind == "text":
        return ["kind: 'text'", f"capacity: {limit_value(document, field['capacity'])}"]
    if kind == "enum":
        return ["kind: 'choice'", f"values: {screaming(field['enum'])}_VALUES"]
    if kind == "array":
        return ["kind: 'list'", f"capacity: {limit_value(document, field['capacity'])}"]
    if kind == "struct" or (kind == "external" and not field.get("inline")):
        return ["kind: 'object'"]
    return None


def shaped_fields(
    document: dict[str, Any], struct_name: str, host_only: bool = False
) -> Iterator[tuple[str, str]]:
    body = document["structs"][struct_name]
    host_only = host_only or bool(body.get("host_only"))
    for field in serialized_fields(body):
        if field.get("flatten"):
            yield from shaped_fields(document, field["struct"], host_only)
            continue
        parts = shape_parts(document, field)
        if parts is None:
            continue
        if host_only or field.get("host_only"):
            parts.append("hostOnly: true")
        yield json_key(field), "{ " + ", ".join(parts) + " }"


def generate_field_shapes(document: dict[str, Any]) -> list[str]:
    lines = [
        "export interface FieldShape {",
        "  readonly kind: 'boolean' | 'integer' | 'real' | 'text' | 'choice' | 'object' | 'list'",
        "  readonly minimum?: number",
        "  readonly maximum?: number",
        "  readonly zeroMeansOff?: boolean",
        "  readonly capacity?: number",
        "  readonly values?: readonly string[]",
        "  readonly hostOnly?: boolean",
        "}",
        "",
        "export const SCHEMA_FIELDS: Record<string, Readonly<Record<string, FieldShape>>> = {",
    ]
    for name, body in document["structs"].items():
        if body.get("serialized") is False:
            continue
        rendered = [f"{key}: {shape}" for key, shape in shaped_fields(document, name)]
        if rendered:
            lines.append(f"  {name}: {{ {', '.join(rendered)} }},")
    lines.extend(["}", ""])
    return lines


def generate_typescript_fields(document: dict[str, Any]) -> list[str]:
    return (
        generate_field_ranges(document)
        + generate_widget_defaults(document)
        + generate_pixel_fields(document)
        + generate_field_shapes(document)
    )
