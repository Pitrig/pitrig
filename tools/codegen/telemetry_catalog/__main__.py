from __future__ import annotations

import argparse
from pathlib import Path
from typing import Any

from ..common import write_or_check
from . import OUTPUTS
from .catalog import load_catalog, load_simhub_mappings, load_v1_mappings
from .cpp import generate_system_fields
from .csharp import generate_csharp
from .errors import LABEL, fail
from .markdown import generate_markdown
from .own_fields import own_fields_csharp
from .released import validate_released_forms
from .simhub import generate_simhub_typescript
from .typescript import generate_typescript


def expected_outputs(
    document: dict[str, Any], fields: list[dict[str, str]]
) -> dict[Path, str]:
    simhub_profile, simhub_mappings = load_simhub_mappings(document, fields)
    validate_released_forms(document, simhub_mappings)
    generators = {
        "system_fields": generate_system_fields,
    }
    games = simhub_profile["games"]
    outputs = {}
    for path, kind in OUTPUTS.items():
        if kind == "typescript":
            outputs[path] = generate_typescript(document, fields, simhub_mappings, games)
        elif kind == "markdown":
            outputs[path] = generate_markdown(document, fields, simhub_mappings, games)
        elif kind == "csharp":
            v1 = {
                "document": document["_v1"],
                "fields": document["_v1"]["_sent"],
                "mappings": load_v1_mappings(document),
            }
            outputs[path] = generate_csharp(
                simhub_profile,
                fields,
                simhub_mappings,
                v1,
                document["label_sets"],
                own_fields_csharp(document),
            )
        elif kind == "simhub_typescript":
            outputs[path] = generate_simhub_typescript(
                simhub_profile, fields, simhub_mappings
            )
        else:
            outputs[path] = generators[kind](document, fields)
    return outputs


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    document, fields = load_catalog()
    write_or_check(expected_outputs(document, fields), args.check, LABEL, fail)
    print(f"telemetry catalog: {len(fields)} fields")


if __name__ == "__main__":
    main()
