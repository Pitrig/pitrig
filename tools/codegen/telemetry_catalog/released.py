from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

from . import FROZEN_V1_SOURCE, RELEASED_IDS_SOURCE, V1_MAPPINGS_SOURCE, V1_SOURCE
from .errors import fail

FORM_KEYS = ("type", "unit", "format", "derived", "codes")


def release_key(version: str) -> tuple[int, ...]:
    return tuple(int(part) for part in version.split("."))


def load_released() -> dict[str, dict[str, Any]]:
    return json.loads(RELEASED_IDS_SOURCE.read_text(encoding="utf-8"))


def file_digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes().replace(b"\r\n", b"\n")).hexdigest()


def last_release_on_v1() -> tuple[int, ...]:
    frozen = json.loads(FROZEN_V1_SOURCE.read_text(encoding="utf-8"))
    for path in (V1_SOURCE, V1_MAPPINGS_SOURCE):
        if file_digest(path) != frozen["sha256"].get(path.name):
            fail(
                f"{path.name} changed, but the plugin serves boards up to release "
                f"{frozen['boards_up_to']} from it as it is; undo the change, or write its new "
                f"digest into {FROZEN_V1_SOURCE.name} if the change is deliberate"
            )
    return release_key(frozen["boards_up_to"])


def wire_form(
    field: dict[str, Any],
    mapping: dict[str, Any],
    wire_ids: dict[str, str],
    label_sets: dict[str, dict[str, str]],
) -> dict[str, Any]:
    form: dict[str, Any] = {"type": field["type"], "unit": field["unit"]}
    if "derived" in field:
        rule = dict(field["derived"])
        rule["source"] = wire_ids[rule.pop("from")]
        form["derived"] = rule
    elif mapping.get("format") is not None:
        form["format"] = mapping["format"]
    if "labels" in field:
        form["codes"] = label_sets[field["labels"]]
    return form


def wire_forms(
    document: dict[str, Any], mappings: dict[str, dict[str, Any]]
) -> dict[str, dict[str, Any]]:
    fields = document["_all"]
    wire_ids = {field["name"]: field["wire_id"] for field in fields}
    return {
        field["wire_id"]: wire_form(
            field, mappings.get(field["name"], {}), wire_ids, document["label_sets"]
        )
        for field in fields
    }


def recorded_form(entry: dict[str, Any]) -> dict[str, Any]:
    return {key: entry[key] for key in FORM_KEYS if key in entry}


def unrecorded(entry: dict[str, Any] | None, form: dict[str, Any]) -> bool:
    if entry is None or not recorded_form(entry):
        return True
    return not form.get("codes", {}).keys() <= entry.get("codes", {}).keys()


def without_codes(form: dict[str, Any]) -> dict[str, Any]:
    return {key: value for key, value in form.items() if key != "codes"}


def changed_codes(recorded: dict[str, Any], form: dict[str, Any]) -> list[str]:
    words = form.get("codes", {})
    return [code for code, word in recorded.get("codes", {}).items() if words.get(code) != word]


def validate_released_identifiers(
    fields: list[dict[str, Any]], v1_fields: list[dict[str, Any]]
) -> None:
    released = load_released()
    v1_release = last_release_on_v1()
    current = {field["wire_id"]: field for field in fields}
    served_to_v1 = {field["wire_id"]: field["name"] for field in v1_fields}
    for identifier, entry in released.items():
        if release_key(entry["since"]) <= v1_release and served_to_v1.get(identifier) != entry["name"]:
            fail(f"wire id {identifier} was released for {entry['name']}, which the v1 catalog must keep")
        field = current.get(identifier)
        if field is None:
            continue
        if entry["name"] not in (field["name"], field.get("released_as")):
            fail(f"wire id {identifier} was released for {entry['name']} and now names {field['name']}")
    for field in fields:
        if "released_as" in field and released.get(field["wire_id"], {}).get("name") != field["released_as"]:
            fail(f"{field['name']} names {field['released_as']} as its released name, which its wire id never had")


def validate_released_forms(
    document: dict[str, Any], mappings: dict[str, dict[str, Any]]
) -> None:
    released = load_released()
    for identifier, form in wire_forms(document, mappings).items():
        recorded = recorded_form(released.get(identifier, {}))
        if recorded and without_codes(recorded) != without_codes(form):
            fail(
                f"wire id {identifier} was released as {json.dumps(without_codes(recorded), sort_keys=True)} "
                f"and is now {json.dumps(without_codes(form), sort_keys=True)}; a released field keeps "
                "its type, unit and text, so a changed one needs a new name and wire id (ADR 0051)"
            )
        changed = changed_codes(recorded, form)
        if changed:
            fail(
                f"wire id {identifier} changed or dropped the words of codes {', '.join(changed)}; a "
                "released code keeps its meaning, so a field whose codes mean something else needs a "
                "new name and wire id (ADR 0051); if only the wording changed, write the new words "
                f"into {RELEASED_IDS_SOURCE.name}"
            )
