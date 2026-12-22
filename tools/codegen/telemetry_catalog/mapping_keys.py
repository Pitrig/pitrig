from __future__ import annotations

from typing import Any

from ..common import unknown_keys
from .errors import fail

WHEEL_TABLES = {
    "wheel_indices",
    "wheel_corners",
    "wheel_suffixes",
    "wheel_codes",
    "wheel_short_corners",
    "wheel_inner_sides",
    "wheel_outer_sides",
}
ROOT_KEYS = {"version", "profile", "fields", "wheel_families", "games", "local_units"} | WHEEL_TABLES
PROFILE_KEYS = {"baud_rate", "frequencies", "parameters", "link"}
LINK_KEYS = {
    "magic",
    "version",
    "port",
    "source_port",
    "maximum_payload",
    "keyframe_interval_ms",
    "header_bytes",
    "sequence_offset",
    "request_interval_ms",
    "silence_ms",
    "field_tables_schema",
}
MAPPING_KEYS = {
    "property",
    "computed",
    "conversion",
    "format",
    "scale",
    "fallback",
    "unavailable_when",
    "unit_property",
    "games",
    "teamlinq",
}


def reject_unknown(where: str, body: dict[str, Any], allowed: set[str]) -> None:
    extra = unknown_keys(body, allowed)
    if extra:
        fail(f"SimHub {where}: unknown key {extra}; it takes {sorted(allowed)}")


def validate_mapping_keys(mappings: dict[str, Any]) -> None:
    reject_unknown("mappings", mappings, ROOT_KEYS)
    reject_unknown("profile", mappings["profile"], PROFILE_KEYS)
    reject_unknown("link", mappings["profile"]["link"], LINK_KEYS)
    for group in ("fields", "wheel_families"):
        for name, mapping in mappings[group].items():
            reject_unknown(f"mapping {name}", mapping, MAPPING_KEYS)
