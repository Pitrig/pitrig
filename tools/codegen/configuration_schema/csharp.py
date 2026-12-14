from __future__ import annotations

from typing import Any

from . import BANNER


def pascal(name: str) -> str:
    stem = name[1:] if name.startswith("k") and name[1:2].isupper() else name
    return "".join(part[:1].upper() + part[1:] for part in stem.split("_"))


def generate_csharp(document: dict[str, Any]) -> str:
    limits = "".join(
        f"        public const int {pascal(name)} = {body['value']};\n"
        for name, body in document["limits"].items()
    )
    payloads = "".join(
        f"        public const int {pascal(name)}PayloadBytes = {body['max_payload']};\n"
        for name, body in document["documents"].items()
    )
    return (
        f"// {BANNER}\n"
        "\n"
        "namespace Pitrig.SimHub\n"
        "{\n"
        "    internal static class ConfigurationContract\n"
        "    {\n"
        f"        public const int SchemaVersion = {document['schema_version']};\n"
        f"{limits}{payloads}"
        "    }\n"
        "}\n"
    )
