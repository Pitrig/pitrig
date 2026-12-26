from __future__ import annotations

from typing import Any

from .errors import fail

IMPLIED_FEATURES = ("lap_timer", "controls", "track_map", "led_profiles")


def implied_fields(fields: list[dict[str, Any]]) -> dict[str, list[dict[str, Any]]]:
    found: dict[str, list[dict[str, Any]]] = {feature: [] for feature in IMPLIED_FEATURES}
    for field in fields:
        feature = field.get("implied_by")
        if feature is None:
            continue
        if feature not in found or not field.get("system"):
            fail(f"implied_by names one of {list(IMPLIED_FEATURES)} on a system field: {field['name']}")
        found[feature].append(field)
    for feature, members in found.items():
        if not members:
            fail(f"no field is implied_by {feature}")
    return found
