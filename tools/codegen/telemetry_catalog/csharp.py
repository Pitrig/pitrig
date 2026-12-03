from __future__ import annotations

from typing import Any

from .constants import UNAVAILABLE_OPERATORS
from .errors import fail
from .csharp_types import csharp_types
from .formats import csharp_steps, default_format

CONVERSIONS = {
    "number": "Number",
    "text": "Text",
    "boolean": "Boolean",
    "timespan_ms": "TimespanMs",
}

NEW_DATA_SEGMENT = ".GameData.NewData."


def literal(value: str | None) -> str:
    if value is None:
        return "null"
    escaped = value.replace("\\", "\\\\").replace('"', '\\"')
    return f'"{escaped}"'


def pascal(name: str) -> str:
    return "".join(part.capitalize() for part in name.split("_"))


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


def csharp_value(value: Any) -> str:
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, str):
        return literal(value)
    return f"{float(value)!r}"


def game_source(game: str, source: dict[str, Any]) -> str:
    values = source.get("values")
    pairs = (
        "null"
        if values is None
        else "new object[] { "
        + ", ".join(f"{literal(key)}, {csharp_value(value)}" for key, value in values.items())
        + " }"
    )
    parts = [
        literal(game),
        literal(source["property"]),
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
        literal(field["wire_id"]),
        literal(field["name"]),
        literal(name),
        literal(None if name is None else property_fallback(name)),
        f"FieldComputation.{computed or 'None'}",
        f"FieldConversion.{CONVERSIONS[mapping.get('conversion', 'number')]}",
        literal(default_format(mapping["format"]) if "format" in mapping else None),
        repr(float(mapping.get("scale", 1))),
        literal(mapping.get("fallback")),
        f"FieldComparison.{pascal(rule['op']) if rule else 'None'}",
        repr(float(rule["value"] if rule else 0)),
        f"FieldRate.{field['rate'].capitalize()}",
        game_sources(mapping, games),
        literal(mapping.get("unit_property")),
        f"{pascal(field['unit'])}Units" if "unit_factors" in mapping else "null",
        f"{pascal(field['unit'])}Offsets" if has_offsets(mapping.get("unit_factors")) else "null",
        csharp_steps(mapping.get("format", "")),
        f"FieldBoards.{boards}",
        literal(v1_name),
        provider_sources(mapping.get("teamlinq"), games),
    ]
    return f"            new TelemetryField({', '.join(parts)}),"


def has_offsets(factors: dict[str, Any] | None) -> bool:
    return factors is not None and any(isinstance(value, list) for value in factors.values())


def dictionary(name: str, pairs: str) -> str:
    return (
        f"        public static readonly System.Collections.Generic.Dictionary<string, double> {name} =\n"
        f"            new System.Collections.Generic.Dictionary<string, double> {{ {pairs} }};\n\n"
    )


def unit_table(unit: str, factors: dict[str, Any]) -> str:
    def part(value: Any, index: int) -> float:
        return float(value[index]) if isinstance(value, list) else float(value if index == 0 else 0)

    scales = ", ".join(f"{{ {literal(name)}, {part(value, 0)!r} }}" for name, value in factors.items())
    table = dictionary(f"{pascal(unit)}Units", scales)
    if not has_offsets(factors):
        return table
    offsets = ", ".join(f"{{ {literal(name)}, {part(value, 1)!r} }}" for name, value in factors.items())
    return table + dictionary(f"{pascal(unit)}Offsets", offsets)


def comparable(mapping: dict[str, Any]) -> str:
    return repr(sorted((key, value) for key, value in mapping.items() if key != "teamlinq"))


def provider_source(source: dict[str, Any], games: dict[str, Any]) -> str:
    names = ", ".join(literal(games[game_id]["simhub"]) for game_id in source.get("only", []))
    pairs = ", ".join(
        f"{float(key)!r}, {float(value)!r}" for key, value in source.get("values", {}).items()
    )
    parts = [
        literal(source["property"]),
        repr(float(source.get("scale", 1))),
        "true" if source.get("signed") else "false",
        literal(source.get("speed_unit")),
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
        field["name"]: v1_mappings[field["name"]]
        for field in v1_fields
        if field["wire_id"] not in shared
    }
    lines.extend(
        entry(field, v1_mappings[field["name"]], games, "V1", field["name"])
        for field in v1_fields
        if field["name"] in only_v1
    )
    return lines, only_v1


FLAG_COMPUTATION = "FlagPrimary"


def flag_words(
    fields: list[dict[str, str]],
    mappings: dict[str, dict[str, Any]],
    label_sets: dict[str, dict[str, str]],
) -> dict[str, str]:
    flagged = [field for field in fields if mappings[field["name"]].get("computed") == FLAG_COMPUTATION]
    if len(flagged) != 1 or "labels" not in flagged[0]:
        fail(f"exactly one field computed by {FLAG_COMPUTATION} names its label set")
    words = label_sets[flagged[0]["labels"]]
    if len({text.casefold() for text in words.values()}) != len(words):
        fail(f"the {flagged[0]['labels']} label set repeats a word, which the plugin reads SimHub's Flag_Name by")
    if words.get("0") is None:
        fail(f"the {flagged[0]['labels']} label set names code 0, the plugin's answer for no flag")
    return words


def flag_codes(words: dict[str, str]) -> str:
    pairs = ", ".join(f"{{ {literal(text)}, {code} }}" for code, text in words.items())
    return (
        "        public static readonly System.Collections.Generic.Dictionary<string, int> FlagCodes =\n"
        "            new System.Collections.Generic.Dictionary<string, int>(System.StringComparer.OrdinalIgnoreCase)\n"
        f"            {{ {pairs} }};\n\n"
    )


def generate_csharp(
    profile: dict[str, Any],
    fields: list[dict[str, str]],
    mappings: dict[str, dict[str, Any]],
    v1: dict[str, Any],
    label_sets: dict[str, dict[str, str]],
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
        f"        public const double Parameter{pascal(name)} = "
        f"{float(parameter['default'])!r};\n\n"
        for name, parameter in profile["parameters"].items()
    )
    units = "".join(unit_table(unit, factors) for unit, factors in profile["local_units"].items())
    units += flag_codes(flag_words(fields, mappings, label_sets))
    types = csharp_types(computation_names, comparison_names)
    return f"""// Generated by tools/codegen/telemetry_catalog. Do not edit.

namespace Pitrig.SimHub
{{
{types}    internal static class TelemetryCatalog
    {{
        public const string LinkMagic = {literal(link["magic"])};

        public const byte LinkVersion = {link["version"]};

        public const int LinkDefaultPort = {link["port"]};

        public const int LinkSourcePort = {link["source_port"]};

        public const int LinkMaximumPayload = {link["maximum_payload"]};

        public const int LinkKeyframeIntervalMs = {link["keyframe_interval_ms"]};

        public const int LinkFieldTablesSchema = {link["field_tables_schema"]};

        public const int FastHertz = {frequencies["fast"]};

        public const int NormalHertz = {frequencies["normal"]};

        public const int SlowHertz = {frequencies["slow"]};

{parameters}{units}        public static readonly System.Collections.Generic.Dictionary<string, string> DerivedSources =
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
