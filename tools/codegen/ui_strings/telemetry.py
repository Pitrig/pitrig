from __future__ import annotations

import json
from typing import Any

from ..telemetry_catalog import SOURCE as TELEMETRY_SOURCE
from ..telemetry_catalog.constants import CATEGORY_LABELS, WHEEL_LABELS
from .errors import fail

SECTION = "telemetry_catalog"
TEXTS = ("title", "description")
WHEEL_LABEL = "{wheel_label}"


def telemetry_entries() -> list[dict[str, Any]]:
    document = json.loads(TELEMETRY_SOURCE.read_text(encoding="utf-8"))
    return [*document["fields"], *document["wheel_families"]]


def english_telemetry() -> dict[str, str]:
    texts = {f"{SECTION}.categories.{category}": label for category, label in CATEGORY_LABELS.items()}
    for text in TEXTS:
        for wheel, label in WHEEL_LABELS.items():
            texts[f"{SECTION}.wheels.{text}.{wheel}"] = label
    for entry in telemetry_entries():
        for text in TEXTS:
            texts[f"{SECTION}.fields.{entry['name']}.{text}"] = entry[text]
    return texts


def flattened(node: Any, path: str) -> dict[str, str]:
    if isinstance(node, str):
        if not node.strip():
            fail(f"'{path}' must not be empty")
        return {path: node}
    if not isinstance(node, dict):
        fail(f"'{path}' must be a string or an object")
    texts: dict[str, str] = {}
    for name, value in node.items():
        texts.update(flattened(value, f"{path}.{name}"))
    return texts


def translated_telemetry(locale: str, section: Any) -> dict[str, str]:
    texts = flattened(section, SECTION)
    for key, english in english_telemetry().items():
        text = texts.get(key)
        if text is None:
            continue
        if (WHEEL_LABEL in text) != (WHEEL_LABEL in english):
            fail(f"'{key}' in {locale} must hold {WHEEL_LABEL} exactly when the English text does")
        if "{" in text.replace(WHEEL_LABEL, ""):
            fail(f"'{key}' in {locale} holds a placeholder other than {WHEEL_LABEL}")
    return texts


def emitted_telemetry(texts: dict[str, str]) -> dict[str, str]:
    rows: dict[str, str] = {}
    for category in CATEGORY_LABELS:
        label = texts.get(f"{SECTION}.categories.{category}")
        if label is not None:
            rows[f"{SECTION}.category.{category}"] = label
    for entry in telemetry_entries():
        for text in TEXTS:
            translated = texts.get(f"{SECTION}.fields.{entry['name']}.{text}")
            if translated is None:
                continue
            for name, shown in expanded(entry["name"], text, translated, texts):
                rows[f"{SECTION}.{name}.{text}"] = shown
    return dict(sorted(rows.items()))


def expanded(name: str, text: str, translated: str, texts: dict[str, str]) -> list[tuple[str, str]]:
    if "{wheel}" not in name:
        return [(name, translated)]
    rows = []
    for wheel in WHEEL_LABELS:
        label = texts.get(f"{SECTION}.wheels.{text}.{wheel}")
        if label is not None:
            rows.append((name.format(wheel=wheel), translated.replace(WHEEL_LABEL, label)))
    return rows


def repeated_titles(texts: dict[str, str]) -> list[str]:
    names: dict[str, list[str]] = {}
    for key, text in emitted_telemetry(texts).items():
        if key.endswith(".title"):
            names.setdefault(text, []).append(key)
    return [f"{text!r} ({', '.join(keys)})" for text, keys in names.items() if len(keys) > 1]
