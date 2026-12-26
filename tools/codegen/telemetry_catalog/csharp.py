from __future__ import annotations

from typing import Any

from ..common import csharp_literal
from .constants import UNAVAILABLE_OPERATORS
from .csharp_types import csharp_types
from .csharp_values import csharp_value, flag_codes, flag_words, has_offsets, pascal, unit_table
from .formats import csharp_steps, default_format
from .game_sources import ANY_GAME
from .implied import implied_fields

CONVERSIONS = {
    "number": "Number",
    "text": "Text",
    "boolean": "Boolean",
    "timespan_ms": "TimespanMs",
}

NEW_DATA_SEGMENT = ".GameData.NewData."


def comparisons() -> list[str]:
    return ["None", *(pascal(operator) for operator in UNAVAILABLE_OPERATORS)]


def property_fallback(name: str) -> str | None:
    if NEW_DATA_SEGMENT not in name:
        return None
    return name.replace(NEW_DATA_SEGMENT, ".GameData.", 1)


def computations(*tables: dict[str, dict[str, Any]]) -> list[str]:
    names = {
        mapping["computed"]
        for table in tables
        for mapping in table.values()
        if "computed" in mapping
    }
    return ["None", *sorted(names)]


def game_source(game: str, source: dict[str, Any]) -> str:
    values = source.get("values")
    pairs = (
        "null"
        if values is None
        else "new object[] { "
        + ", ".join(f"{csharp_literal(key)}, {csharp_value(value)}" for key, value in values.items())
        + " }"
    )
    parts = [
        csharp_literal(game),
        csharp_literal(source["property"]),
        repr(float(source.get("scale", 1))),
        pairs,
        csharp_value(source["default"]) if "default" in source else "null",
        str(source.get("bit", -1)),
        "true" if source.get("clock") else "false",
    ]
    return f"new GameSource({', '.join(parts)})"


def game_sources(mapping: dict[str, Any], games: dict[str, Any]) -> str:
    sources = [
        game_source(games[game_id]["simhub"], source)
        for game_id, source in mapping.get("games", {}).items()
        if isinstance(source, dict)
    ]
    return "null" if not sources else "new[] { " + ", ".join(sources) + " }"


def entry(
    field: dict[str, str],
    mapping: dict[str, Any],
    games: dict[str, Any],
    boards: str,
    v1_name: str | None,
) -> str:
    name = mapping.get("property")
    computed = mapping.get("computed")
    rule = mapping.get("unavailable_when")
    parts = [
        csharp_literal(field["wire_id"]),
        csharp_literal(field["name"]),
        csharp_literal(name),
        csharp_literal(None if name is None else property_fallback(name)),
        f"FieldComputation.{computed or 'None'}",
        f"FieldConversion.{CONVERSIONS[mapping.get('conversion', 'number')]}",
        csharp_literal(default_format(mapping["format"]) if "format" in mapping else None),
        repr(float(mapping.get("scale", 1))),
        csharp_literal(mapping.get("fallback")),
        f"FieldComparison.{pascal(rule['op']) if rule else 'None'}",
        repr(float(rule["value"] if rule else 0)),
        f"FieldRate.{field['rate'].capitalize()}",
        game_sources(mapping, games),
        csharp_literal(mapping.get("unit_property")),
        f"{pascal(field['unit'])}Units" if "unit_factors" in mapping else "null",
        f"{pascal(field['unit'])}Offsets" if has_offsets(mapping.get("unit_factors")) else "null",
        csharp_steps(mapping.get("format", "")),
        f"FieldBoards.{boards}",
        csharp_literal(v1_name),
        provider_sources(mapping.get("teamlinq"), games),
    ]
    return f"            new TelemetryField({', '.join(parts)}),"


def comparable(mapping: dict[str, Any], *ignored: str) -> str:
    return repr(sorted((key, value) for key, value in mapping.items() if key not in ("teamlinq", *ignored)))


def per_game(mapping: dict[str, Any]) -> str:
    games = {game: source for game, source in mapping.get("games", {}).items() if game != ANY_GAME}
    return comparable({**mapping, "games": games}, "property", "computed")


def with_provider(v1_mapping: dict[str, Any], mapping: dict[str, Any] | None) -> dict[str, Any]:
    if mapping is None or "teamlinq" not in mapping or per_game(v1_mapping) != per_game(mapping):
        return v1_mapping
    return {**v1_mapping, "teamlinq": mapping["teamlinq"]}


def provider_source(source: dict[str, Any], games: dict[str, Any]) -> str:
    names = ", ".join(csharp_literal(games[game_id]["simhub"]) for game_id in source.get("only", []))
    pairs = ", ".join(
        f"{float(key)!r}, {float(value)!r}" for key, value in source.get("values", {}).items()
    )
    parts = [
        csharp_literal(source["property"]),
        repr(float(source.get("scale", 1))),
        "true" if source.get("signed") else "false",
        csharp_literal(source.get("speed_unit")),
        f"new[] {{ {names} }}" if names else "null",
        f"new object[] {{ {pairs} }}" if pairs else "null",
    ]
    return f"new ProviderSource({', '.join(parts)})"


def provider_sources(sources: list[dict[str, Any]] | None, games: dict[str, Any]) -> str:
    if not sources:
        return "null"
    parts = [provider_source(source, games) for source in sources]
    return "new[] { " + ", ".join(parts) + " }"


def board_entries(
    fields: list[dict[str, str]],
    mappings: dict[str, dict[str, Any]],
    v1_fields: list[dict[str, str]],
    v1_mappings: dict[str, dict[str, Any]],
    games: dict[str, Any],
) -> tuple[list[str], dict[str, dict[str, Any]]]:
    served = {field["wire_id"]: field for field in v1_fields}
    current = {field["wire_id"]: field for field in fields}
    shared = {
        identifier
        for identifier, field in current.items()
        if identifier in served
        and comparable(mappings[field["name"]]) == comparable(v1_mappings[served[identifier]["name"]])
    }
    lines = [
        entry(
            field,
            mappings[field["name"]],
            games,
            "Both" if field["wire_id"] in shared else "V2",
            served[field["wire_id"]]["name"] if field["wire_id"] in shared else None,
        )
        for field in fields
    ]
    only_v1 = {
        field["name"]: with_provider(v1_mappings[field["name"]], mappings.get(field["name"]))
        for field in v1_fields
        if field["wire_id"] not in shared
    }
    lines.extend(
        entry(field, only_v1[field["name"]], games, "V1", field["name"])
        for field in v1_fields
        if field["name"] in only_v1
    )
    return lines, only_v1


def released_implied(fields: list[dict[str, str]], v1_fields: list[dict[str, str]]) -> str:
    released = {field["wire_id"]: field["name"] for field in v1_fields}
    text = ""
    for feature, members in implied_fields(fields).items():
        names = ", ".join(csharp_literal(released[field["wire_id"]]) for field in members if field["wire_id"] in released)
        if names:
            text += f"        public static readonly string[] Implied{pascal(feature)} = {{ {names} }};\n\n"
    return text


def generate_csharp(
    profile: dict[str, Any],
    fields: list[dict[str, str]],
    mappings: dict[str, dict[str, Any]],
    v1: dict[str, Any],
    label_sets: dict[str, dict[str, str]],
    own_fields: str,
) -> str:
    derived_entries = "".join(
        f'            {{ "{field["name"]}", "{field["derived"]["from"]}" }},\n'
        for field in v1["document"].get("_derived", [])
    )
    link = profile["link"]
    frequencies = profile["frequencies"]
    lines, only_v1 = board_entries(fields, mappings, v1["fields"], v1["mappings"], profile["games"])
    entries = "\n".join(lines)
    computation_names = ",\n        ".join(computations(mappings, only_v1))
    comparison_names = ",\n        ".join(comparisons())
    parameters = "".join(
        f"        public const double Parameter{pascal(name)}{suffix} = "
        f"{float(parameter[key])!r};\n\n"
        for name, parameter in profile["parameters"].items()
        for suffix, key in (("", "default"), ("Minimum", "minimum"), ("Maximum", "maximum"))
    )
    games = "".join(
        f"\n        public const string Game{pascal(game_id)} = {csharp_literal(game['simhub'])};\n"
        for game_id, game in profile["games"].items()
    )
    game_labels = "".join(
        f"            {{ {csharp_literal(game['simhub'])}, {csharp_literal(game['label'])} }},\n"
        for game in profile["games"].values()
    )
    units = "".join(unit_table(unit, factors) for unit, factors in profile["local_units"].items())
    units += flag_codes(flag_words(fields, mappings, label_sets))
    types = csharp_types(computation_names, comparison_names)
    implied = released_implied(fields, v1["fields"])
    return f"""// Generated by tools/codegen/telemetry_catalog. Do not edit.

namespace Pitrig.SimHub
{{
{types}    internal static class TelemetryCatalog
    {{
        public const string LinkMagic = {csharp_literal(link["magic"])};

        public const byte LinkVersion = {link["version"]};

        public const int LinkDefaultPort = {link["port"]};

        public const int LinkSourcePort = {link["source_port"]};

        public const int LinkMaximumPayload = {link["maximum_payload"]};

        public const int LinkKeyframeIntervalMs = {link["keyframe_interval_ms"]};

        public const int LinkFieldTablesSchema = {link["field_tables_schema"]};

        public const int LinkHeaderBytes = {link["header_bytes"]};

        public const int LinkSequenceOffset = {link["sequence_offset"]};

        public const int LinkRequestIntervalMs = {link["request_interval_ms"]};

        public const int LinkSilenceMs = {link["silence_ms"]};
{games}
        public static readonly System.Collections.Generic.Dictionary<string, string> GameLabels =
            new System.Collections.Generic.Dictionary<string, string>(System.StringComparer.Ordinal)
        {{
{game_labels}        }};

        public const int FastHertz = {frequencies["fast"]};

        public const int NormalHertz = {frequencies["normal"]};

        public const int SlowHertz = {frequencies["slow"]};

{own_fields}{parameters}{implied}{units}        public static readonly System.Collections.Generic.Dictionary<string, string> DerivedSources =
            new System.Collections.Generic.Dictionary<string, string>(System.StringComparer.Ordinal)
        {{
{derived_entries}        }};

        public static readonly TelemetryField[] Fields =
        {{
{entries}
        }};
    }}
}}
"""
