from __future__ import annotations

from ..common import ROOT

SOURCE = ROOT / "telemetry" / "telemetry_catalog.json"
SIMHUB_MAPPINGS_SOURCE = ROOT / "telemetry" / "simhub_generic_mappings.json"
RELEASED_IDS_SOURCE = ROOT / "telemetry" / "released_wire_ids.json"
V1_SOURCE = ROOT / "telemetry" / "telemetry_catalog_v1.json"
V1_MAPPINGS_SOURCE = ROOT / "telemetry" / "simhub_generic_mappings_v1.json"
FROZEN_V1_SOURCE = ROOT / "telemetry" / "frozen_v1.json"
SCHEMA_SOURCE = ROOT / "configuration" / "configuration_schema.json"
RELEASED_SCHEMAS_SOURCE = ROOT / "configuration" / "released_schemas.json"
OUTPUTS = {
    ROOT
    / "firmware/services/telemetry/include/telemetry_system_fields_generated.hpp": "system_fields",
    ROOT / "configurator/src/shared/telemetry-catalog.ts": "typescript",
    ROOT / "configurator/src/shared/simhub-data.ts": "simhub_typescript",
    ROOT / "docs/telemetry-catalog.md": "markdown",
    ROOT / "simhub/plugin/Pitrig.SimHub/Generated/TelemetryCatalog.g.cs": "csharp",
}
