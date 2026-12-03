from __future__ import annotations

import json
from typing import Any

from pathlib import Path

from . import RELEASED_IDS_SOURCE, SIMHUB_MAPPINGS_SOURCE, SOURCE, V1_MAPPINGS_SOURCE, V1_SOURCE
from .labels import validate_labels
from .constants import UNSIGNED_UNAVAILABLE, VALID_RATES, WHEEL_LABELS
from .errors import fail
from .game_sources import validate_games_table
from .validate import (
    report_key_mismatch,
    validate_field,
    validate_identifier,
    validate_link,
    validate_local_units,
    validate_parameters,
    validate_simhub_mapping,
)
from .titles import validate_titles
from .derived import validate_derived


def load_catalog() -> tuple[dict[str, Any], list[dict[str, str]]]:
    document, sent = read_catalog(SOURCE)
    v1_document, _ = read_catalog(V1_SOURCE)
    validate_released_identifiers(document["_all"], v1_document["_all"])
    validate_labels(document)
    validate_titles(document["_all"])
    document["_v1"] = v1_document
    return document, sent


def read_catalog(source: Path) -> tuple[dict[str, Any], list[dict[str, str]]]:
    document = json.loads(source.read_text(encoding="utf-8"))
    fields = [dict(field) for field in document["fields"]]
    wheels = document["wheels"]
    for family in document["wheel_families"]:
        for wheel in wheels:
            expanded = dict(family)
            expanded.pop("wire_ids", None)
            identifier = family.get("wire_ids", {}).get(wheel)
            if identifier is not None:
                expanded["wire_id"] = identifier
            expanded["name"] = family["name"].format(wheel=wheel)
            if "title" in family:
                expanded["title"] = family["title"].format(wheel_label=WHEEL_LABELS[wheel])
            expanded["description"] = family["description"].format(
                wheel_label=WHEEL_LABELS[wheel]
            )
            fields.append(expanded)

    names: set[str] = set()
    identifiers: set[str] = set()
    for field in fields:
        validate_field(field)
        name = field["name"]
        if name in names:
            fail(f"duplicate canonical field name: {name}")
        names.add(name)
        identifier = field.get("wire_id")
        if identifier is None:
            fail(f"field has no wire_id; give it one no release has used: {name}")
        validate_identifier(identifier)
        if identifier in identifiers:
            fail(f"duplicate SimHub wire identifier: {identifier}")
        identifiers.add(identifier)

    derived = [field for field in fields if "derived" in field]
    sent = [field for field in fields if "derived" not in field]
    expected = document["expected_field_count"]
    maximum = document["maximum_fields"]
    if len(sent) != expected:
        fail(f"expected {expected} sent fields, expanded {len(sent)}")
    if len(sent) > maximum:
        fail(f"expanded catalog exceeds maximum field count {maximum}")
    validate_derived(derived, sent)
    document["_derived"] = derived
    document["_all"] = fields
    document["_sent"] = sent
    return document, sent


def validate_released_identifiers(
    fields: list[dict[str, Any]], v1_fields: list[dict[str, Any]]
) -> None:
    released = json.loads(RELEASED_IDS_SOURCE.read_text(encoding="utf-8"))
    current = {field["wire_id"]: field for field in fields}
    served_to_v1 = {field["wire_id"]: field["name"] for field in v1_fields}
    for identifier, entry in released.items():
        if served_to_v1.get(identifier) != entry["name"]:
            fail(f"wire id {identifier} was released for {entry['name']}, which the v1 catalog must keep")
        field = current.get(identifier)
        if field is None:
            continue
        if entry["name"] not in (field["name"], field.get("released_as")):
            fail(f"wire id {identifier} was released for {entry['name']} and now names {field['name']}")
    for field in fields:
        if "released_as" in field and released.get(field["wire_id"], {}).get("name") != field["released_as"]:
            fail(f"{field['name']} names {field['released_as']} as its released name, which its wire id never had")


def load_v1_mappings(document: dict[str, Any]) -> dict[str, dict[str, Any]]:
    v1 = document["_v1"]
    return load_simhub_mappings(v1, v1["_sent"], V1_MAPPINGS_SOURCE)[1]


def load_simhub_mappings(
    document: dict[str, Any], fields: list[dict[str, str]], source: Path = SIMHUB_MAPPINGS_SOURCE
) -> tuple[dict[str, Any], dict[str, dict[str, Any]]]:
    mappings = json.loads(source.read_text(encoding="utf-8"))
    scalar_names = {field["name"] for field in document["fields"] if "derived" not in field}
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
    validate_link(profile["link"], frozen=source != SIMHUB_MAPPINGS_SOURCE)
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
        "{code}": mappings.get("wheel_codes", mappings["wheel_short_corners"]),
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
    if isinstance(mapping.get("teamlinq"), list):
        expanded["teamlinq"] = [
            {**source, "property": substitute(source["property"], wheel, placeholders)} for source in mapping["teamlinq"]
        ]
    if isinstance(mapping.get("games"), dict):
        expanded["games"] = {
            game: source
            if source is True
            else {**source, "property": substitute(source["property"], wheel, placeholders)}
            for game, source in mapping["games"].items()
        }
    return expanded
