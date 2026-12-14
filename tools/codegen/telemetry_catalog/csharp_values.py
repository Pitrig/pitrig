from __future__ import annotations

from typing import Any

from .errors import fail

FLAG_COMPUTATION = "FlagPrimary"


def literal(value: str | None) -> str:
    if value is None:
        return "null"
    escaped = value.replace("\\", "\\\\").replace('"', '\\"')
    return f'"{escaped}"'


def pascal(name: str) -> str:
    return "".join(part.capitalize() for part in name.split("_"))


def csharp_value(value: Any) -> str:
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, str):
        return literal(value)
    return f"{float(value)!r}"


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
