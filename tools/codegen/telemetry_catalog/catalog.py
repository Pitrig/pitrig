from __future__ import annotations

import json
from typing import Any

from . import SIMHUB_MAPPINGS_SOURCE, SOURCE, WIRE_LOCK
from .constants import UNSIGNED_UNAVAILABLE, VALID_RATES, WHEEL_LABELS
from .errors import fail
from .game_sources import validate_games_table
from .validate import (
    automatic_identifier,
    report_key_mismatch,
    validate_field,
    validate_identifier,
    validate_link,
    validate_local_units,
    validate_parameters,
    validate_simhub_mapping,
)


def load_catalog() -> tuple[dict[str, Any], list[dict[str, str]]]:
    document = json.loads(SOURCE.read_text(encoding="utf-8"))
    fields = [dict(field) for field in document["fields"]]
    wheels = document["wheels"]
    for family in document["wheel_families"]:
        for wheel in wheels:
            expanded = dict(family)
            expanded["name"] = family["name"].format(wheel=wheel)
            expanded["description"] = family["description"].format(
                wheel_label=WHEEL_LABELS[wheel]
            )
            fields.append(expanded)

    expected = document["expected_field_count"]
    maximum = document["maximum_fields"]
    if len(fields) != expected:
        fail(f"expected {expected} fields, expanded {len(fields)}")
    if len(fields) > maximum:
        fail(f"expanded catalog exceeds maximum field count {maximum}")

    names: set[str] = set()
    identifiers: set[str] = set()
    for field in fields:
        validate_field(field)
        name = field["name"]
        if name in names:
            fail(f"duplicate canonical field name: {name}")
        names.add(name)
        identifier = field.get("wire_id")
        if identifier is not None:
            validate_identifier(identifier)
            if identifier in identifiers:
                fail(f"duplicate SimHub wire identifier: {identifier}")
            identifiers.add(identifier)

    locked = load_wire_lock()
    owners = {identifier: name for name, identifier in locked.items()}
    for field in fields:
        identifier = field.get("wire_id")
        owner = owners.get(identifier)
        if identifier is not None and owner is not None and owner != field["name"]:
            fail(f"{field['name']} claims wire_id {identifier}, which {WIRE_LOCK.name} keeps for "
                 f"{owner}; a released id never changes owner")
        if identifier is not None and locked.get(field["name"], identifier) != identifier:
            fail(f"{field['name']} has wire_id {identifier}, but {WIRE_LOCK.name} holds "
                 f"{locked[field['name']]}; a wire id never changes")
    explicit = set(identifiers)
    for field in fields:
        identifier = locked.get(field["name"])
        if "wire_id" in field or identifier is None:
            continue
        if identifier in explicit:
            fail(f"{field['name']} is locked to {identifier}, which another field claims")
        field["wire_id"] = identifier
        identifiers.add(identifier)
    reserved = identifiers | set(locked.values())
    next_identifier = 0
    for field in fields:
        if "wire_id" in field:
            continue
        while True:
            identifier = automatic_identifier(next_identifier)
            next_identifier += 1
            if identifier not in reserved:
                break
        field["wire_id"] = identifier
        identifiers.add(identifier)
        reserved.add(identifier)

    return document, fields


def load_wire_lock() -> dict[str, str]:
    if not WIRE_LOCK.exists():
        return {}
    locked = json.loads(WIRE_LOCK.read_text(encoding="utf-8"))
    if len(set(locked.values())) != len(locked):
        fail(f"{WIRE_LOCK.name} gives one wire id to two names")
    return locked


def generate_wire_lock(fields: list[dict[str, str]]) -> str:
    locked = load_wire_lock()
    for field in fields:
        locked.setdefault(field["name"], field["wire_id"])
    lines = [f"  {json.dumps(name)}: {json.dumps(identifier)}" for name, identifier in locked.items()]
    return "{\n" + ",\n".join(lines) + "\n}\n"


def load_simhub_mappings(
    document: dict[str, Any], fields: list[dict[str, str]]
) -> tuple[dict[str, Any], dict[str, dict[str, Any]]]:
    mappings = json.loads(SIMHUB_MAPPINGS_SOURCE.read_text(encoding="utf-8"))
    scalar_names = {field["name"] for field in document["fields"]}
    family_names = {family["name"] for family in document["wheel_families"]}
    if set(mappings["fields"]) != scalar_names:
        report_key_mismatch("SimHub scalar mappings", scalar_names, set(mappings["fields"]))
    if set(mappings["wheel_families"]) != family_names:
        report_key_mismatch(
            "SimHub wheel-family mappings",
            family_names,
            set(mappings["wheel_families"]),
        )

    profile = mappings["profile"]
    frequencies = profile["frequencies"]
    if set(frequencies) != VALID_RATES:
        report_key_mismatch("SimHub frequencies", VALID_RATES, set(frequencies))
    if not isinstance(profile["baud_rate"], int) or not 9_600 <= profile["baud_rate"] <= 2_000_000:
        fail("SimHub profile baud_rate must be an integer from 9600 to 2000000")
    validate_link(profile["link"])
    parameters = profile.setdefault("parameters", {})
    validate_parameters(parameters)
    local_units = mappings["local_units"]
    validate_local_units(local_units)
    profile["local_units"] = local_units
    games = mappings["games"]
    validate_games_table(games)
    profile["games"] = games

    expanded = {name: dict(mapping) for name, mapping in mappings["fields"].items()}
    placeholders = {
        "{suffix}": mappings["wheel_suffixes"],
        "{index}": mappings["wheel_indices"],
        "{corner}": mappings["wheel_corners"],
        "{short_corner}": mappings["wheel_short_corners"],
        "{inner_side}": mappings["wheel_inner_sides"],
        "{outer_side}": mappings["wheel_outer_sides"],
    }
    for label, table in placeholders.items():
        if set(table) != set(document["wheels"]):
            report_key_mismatch(f"SimHub wheel {label}", set(document["wheels"]), set(table))
    for family_name, mapping in mappings["wheel_families"].items():
        for wheel in document["wheels"]:
            expanded[family_name.format(wheel=wheel)] = wheel_mapping(mapping, wheel, placeholders)

    field_names = {field["name"] for field in fields}
    if set(expanded) != field_names:
        report_key_mismatch("expanded SimHub mappings", field_names, set(expanded))
    for field in fields:
        mapping = expanded[field["name"]]
        if "unit_property" in mapping and field["unit"] in local_units:
            mapping["unit_factors"] = local_units[field["unit"]]
        validate_simhub_mapping(field, mapping, games)
        if field["type"] == "uint32":
            mapping.setdefault("unavailable_when", dict(UNSIGNED_UNAVAILABLE))
    return profile, expanded


def substitute(text: str, wheel: str, placeholders: dict[str, dict[str, str]]) -> str:
    for placeholder, table in placeholders.items():
        text = text.replace(placeholder, table[wheel])
    return text


def wheel_mapping(
    mapping: dict[str, Any], wheel: str, placeholders: dict[str, dict[str, str]]
) -> dict[str, Any]:
    expanded = dict(mapping)
    for key in ("property", "computed"):
        if key in expanded:
            expanded[key] = substitute(expanded[key], wheel, placeholders)
    if isinstance(mapping.get("games"), dict):
        expanded["games"] = {
            game: source
            if source is True
            else {**source, "property": substitute(source["property"], wheel, placeholders)}
            for game, source in mapping["games"].items()
        }
    return expanded
