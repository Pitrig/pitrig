#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import re
import subprocess

from previous_release import ROOT, previous_release_tag, tag_exists

SCHEMA = "configuration/configuration_schema.json"
CATALOG = "telemetry/telemetry_catalog.json"
PROTOCOL_DOCS = ("docs/control-protocol.md", "docs/font-assets.md", "docs/image-assets.md", "docs/ota.md")
PROTOCOL_LINE = re.compile(r"`(@PR:[^`]+)`|^(@PR:\S+)", re.MULTILINE)
PLACEHOLDER = re.compile(r"<[^>]*>")
FIELD_KEYS = ("kind", "json", "flatten", "count_field", "enum", "struct", "host_only", "zero_means_off")
NARROWER = {
    "minimum": lambda before, after: after > before,
    "maximum": lambda before, after: after < before,
    "capacity": lambda before, after: after < before,
}


def released(tag: str, path: str) -> str | None:
    result = subprocess.run(["git", "show", f"{tag}:{path}"], cwd=ROOT, capture_output=True, encoding="utf-8")
    return result.stdout if result.returncode == 0 else None


def current(path: str) -> str | None:
    file = ROOT / path
    return file.read_text(encoding="utf-8") if file.exists() else None


def shown(value: object) -> str:
    return "nothing" if value is None else json.dumps(value)


def bound_of(schema: dict, value: object) -> tuple[object, object]:
    for table in ("limits", "constants"):
        entry = schema.get(table, {}).get(value) if isinstance(value, str) else None
        if isinstance(entry, dict):
            return entry["value"], entry.get("host_value", entry["value"])
    return value, value


def shown_bound(bound: tuple[object, object]) -> str:
    board, files = bound
    return shown(board) if board == files else f"{shown(board)} on a board and {shown(files)} in a file"


def bound_changes(path: str, before: dict, after: dict, schemas: tuple[dict, dict], same_schema: bool) -> list[str]:
    found = []
    for key, narrower in NARROWER.items():
        old, new = bound_of(schemas[0], before.get(key)), bound_of(schemas[1], after.get(key))
        tighter = any(now is not None and (was is None or narrower(was, now)) for was, now in zip(old, new))
        if old != new and (same_schema or tighter):
            found.append(f"{path} {key} {shown_bound(old)} became {shown_bound(new)}")
    return found


def field_changes(path: str, before: dict, after: dict | None, schemas: tuple[dict, dict], same_schema: bool) -> list[str]:
    if after is None:
        return [f"{path} is gone"]
    found = [
        f"{path} {key} {shown(before.get(key))} became {shown(after.get(key))}"
        for key in FIELD_KEYS
        if before.get(key) != after.get(key)
    ]
    variants, now = before.get("json_variants", {}), after.get("json_variants", {})
    gone = [key for key, struct in variants.items() if now.get(key) != struct]
    added = [key for key in now if key not in variants]
    if gone or (same_schema and added):
        found.append(f"{path} takes the variants {', '.join(sorted(now))} instead of {', '.join(sorted(variants))}")
    default = bound_of(schemas[0], before.get("default")), bound_of(schemas[1], after.get("default"))
    if default[0] != default[1]:
        found.append(f"{path} default {shown_bound(default[0])} became {shown_bound(default[1])}")
    found += bound_changes(path, before, after, schemas, same_schema)
    required = bool(before.get("required")), bool(after.get("required"))
    if required[0] != required[1] and (same_schema or required[1]):
        found.append(f"{path} required {shown(required[0])} became {shown(required[1])}")
    return found


def limit_changes(old: dict, new: dict, same_schema: bool) -> list[str]:
    found = []
    for name in old.get("limits", {}):
        if name not in new.get("limits", {}):
            found.append(f"limit {name} is gone")
            continue
        was, now = bound_of(old, name), bound_of(new, name)
        if any(after < before for before, after in zip(was, now)) or (same_schema and was != now):
            found.append(f"limit {name} {shown_bound(was)} became {shown_bound(now)}")
    return found


def enum_changes(old: dict, new: dict, same_schema: bool) -> list[str]:
    found = []
    for name, enum in old.get("enums", {}).items():
        now = new.get("enums", {}).get(name, {"json_values": [], "default": None})
        gone = [value for value in enum["json_values"] if value not in now["json_values"]]
        added = [value for value in now["json_values"] if value not in enum["json_values"]]
        if gone:
            found.append(f"enum {name} no longer takes {', '.join(gone)}")
        if added and same_schema:
            found.append(f"enum {name} now takes {', '.join(added)}")
        if enum.get("default") != now.get("default"):
            found.append(f"enum {name} default {shown(enum.get('default'))} became {shown(now.get('default'))}")
    return found


def serialized_structs(schema: dict) -> dict[str, dict]:
    return {name: struct for name, struct in schema.get("structs", {}).items() if struct.get("serialized", True)}


def serialized_fields(struct: dict) -> dict[str, dict]:
    return {field["name"]: field for field in struct["fields"] if field.get("serialized", True)}


def struct_changes(old: dict, new: dict, same_schema: bool) -> list[str]:
    found = []
    old_structs, new_structs = serialized_structs(old), serialized_structs(new)
    for name, struct in old_structs.items():
        now = new_structs.get(name)
        if now is None:
            found.append(f"{name} is gone")
            continue
        if struct.get("widget_type") != now.get("widget_type"):
            found.append(f"{name} widget type {shown(struct.get('widget_type'))} became {shown(now.get('widget_type'))}")
        before, after = serialized_fields(struct), serialized_fields(now)
        for field_name, field in before.items():
            found += field_changes(f"{name}.{field_name}", field, after.get(field_name), (old, new), same_schema)
        if same_schema:
            found += [f"{name}.{field_name} is new" for field_name in after if field_name not in before]
    if same_schema:
        found += [f"{name} is new" for name in new_structs if name not in old_structs]
    return found


def document_changes(old: dict, new: dict, same_schema: bool) -> list[str]:
    found = []
    for name, document in old.get("documents", {}).items():
        now = new.get("documents", {}).get(name)
        if now is None:
            found.append(f"document {name} is gone")
            continue
        if set(document["sections"]) - set(now["sections"]) or (same_schema and document["sections"] != now["sections"]):
            found.append(f"document {name} sections {shown(document['sections'])} became {shown(now['sections'])}")
        if now["max_payload"] < document["max_payload"] or (same_schema and now["max_payload"] != document["max_payload"]):
            found.append(f"document {name} max_payload {document['max_payload']} became {now['max_payload']}")
    for name, external in old.get("external_types", {}).items():
        keys = set(external.get("keys", [])) - set(new.get("external_types", {}).get(name, {}).get("keys", []))
        if keys:
            found.append(f"{name} no longer takes {', '.join(sorted(keys))}")
    return found


def schema_changes(old: dict, new: dict) -> list[str]:
    version, now = old.get("schema_version"), new.get("schema_version")
    same_schema = version == now
    found = [
        *document_changes(old, new, same_schema),
        *limit_changes(old, new, same_schema),
        *enum_changes(old, new, same_schema),
        *struct_changes(old, new, same_schema),
    ]
    if not same_schema:
        return [
            f"schema {version} became {now}: the configurator refuses to save to a board that reads the old one",
            *found,
        ]
    if found:
        found.insert(
            0,
            f"schema_version is still {now} but the schema changed: a board on the previous firmware is asked "
            "before a save and refuses what it cannot read, and a breaking change to a public property raises it "
            "(docs/device-configuration.md)",
        )
    return found


def catalog_fields(catalog: dict) -> dict[str, dict]:
    fields = {field["name"]: field for field in catalog.get("fields", [])}
    for family in catalog.get("wheel_families", []):
        for wheel in catalog.get("wheels", []):
            fields[family["name"].replace("{wheel}", wheel)] = family
    return fields


def catalog_changes(old: dict, new: dict) -> list[str]:
    found = []
    fields = catalog_fields(new)
    for name, field in catalog_fields(old).items():
        now = fields.get(name)
        if now is None:
            found.append(f"telemetry field {name} is gone")
            continue
        for key in ("type", "unit"):
            if field.get(key) != now.get(key):
                found.append(f"telemetry field {name} {key} {field.get(key)} became {now.get(key)}")
    for name, words in old.get("label_sets", {}).items():
        now = new.get("label_sets", {}).get(name, {})
        changed = [code for code, word in words.items() if now.get(code) != word]
        if changed:
            found.append(f"label set {name} changed or dropped the codes {', '.join(changed)}")
    return found


def protocol_entries(texts: list[str]) -> dict[str, set[str]]:
    entries: dict[str, set[str]] = {}
    for text in texts:
        for quoted, listed in PROTOCOL_LINE.findall(text):
            segments = PLACEHOLDER.sub("<>", (quoted or listed).replace("\\|", "|")).split(":")
            split = next((index for index, segment in enumerate(segments) if "=" in segment), len(segments))
            payload = ":".join(segments[split:])
            keys = {item.split("=", 1)[0] for item in payload.split(",") if "=" in item}
            entries.setdefault(":".join(segments[:split]), set()).update(keys)
    return entries


def protocol_changes(old: dict[str, set[str]], new: dict[str, set[str]]) -> list[str]:
    found = []
    for line, keys in sorted(old.items()):
        if line not in new:
            found.append(f"protocol line {line} is no longer documented")
        elif keys - new[line]:
            found.append(f"{line} no longer carries {', '.join(sorted(keys - new[line]))}")
    return found


def report(tag: str) -> list[str]:
    schemas = [json.loads(text or "{}") for text in (released(tag, SCHEMA), current(SCHEMA))]
    catalogs = [json.loads(text or "{}") for text in (released(tag, CATALOG), current(CATALOG))]
    protocols = [
        protocol_entries([released(tag, path) or "" for path in PROTOCOL_DOCS]),
        protocol_entries([current(path) or "" for path in PROTOCOL_DOCS]),
    ]
    return [*schema_changes(*schemas), *catalog_changes(*catalogs), *protocol_changes(*protocols)]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--since", help="a release tag; the newest one in CHANGELOG.md by default")
    tag = parser.parse_args().since or previous_release_tag()
    if tag is None or not tag_exists(tag):
        raise SystemExit(f"no release tag {tag or 'named in CHANGELOG.md'} in this checkout")
    found = report(tag)
    print(f"since {tag}: {len(found)} changes in the schema, the catalog or the protocol")
    for line in found:
        print(f"- {line}")


if __name__ == "__main__":
    main()
