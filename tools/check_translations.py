#!/usr/bin/env python3
from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path

from codegen.ui_strings import BASE_LOCALE, SOURCE
from codegen.ui_strings.catalog import Message, available_locales, load_messages, load_telemetry
from codegen.ui_strings.telemetry import english_telemetry, repeated_titles

SOURCES = SOURCE / "sources"
LISTED_KEYS = 8


def source_hash(message: Message) -> str:
    text = "\n".join(f"{form or ''}={message.forms[form]}" for form in message.forms)
    return hashlib.sha1(text.encode("utf-8")).hexdigest()[:8]


def current_hashes() -> dict[str, str]:
    messages = load_messages(BASE_LOCALE)
    telemetry = {key: Message({None: text}, ()) for key, text in english_telemetry().items()}
    return {key: source_hash(message) for key, message in sorted({**messages, **telemetry}.items())}


def sources_path(locale: str) -> Path:
    return SOURCES / f"{locale}.json"


def recorded(locale: str) -> dict[str, str]:
    path = sources_path(locale)
    if not path.exists():
        return {}
    return json.loads(path.read_text(encoding="utf-8"))


def translated_locales() -> list[str]:
    return [locale for locale in available_locales() if locale != BASE_LOCALE]


def accepted(locale: str, hashes: dict[str, str], keys: list[str] | None) -> dict[str, str]:
    if keys is None:
        return hashes
    known = recorded(locale)
    return {key: hashes[key] if key in keys else known[key] for key in hashes if key in keys or key in known}


def accept(locales: list[str], hashes: dict[str, str], keys: list[str] | None) -> None:
    SOURCES.mkdir(exist_ok=True)
    for locale in locales:
        sources = accepted(locale, hashes, keys)
        text = json.dumps(sources, indent=2, ensure_ascii=False) + "\n"
        sources_path(locale).write_text(text, encoding="utf-8")
        print(f"translations: recorded {len(keys or sources)} source texts for {locale}")


def listed(keys: list[str]) -> str:
    shown = ", ".join(keys[:LISTED_KEYS])
    return shown if len(keys) <= LISTED_KEYS else f"{shown} and {len(keys) - LISTED_KEYS} more"


def problems_of(locale: str, hashes: dict[str, str]) -> list[str]:
    known = recorded(locale)
    changed = sorted(key for key in hashes if key in known and known[key] != hashes[key])
    unrecorded = sorted(set(hashes) - set(known))
    stale = sorted(set(known) - set(hashes))
    found = []
    if changed:
        found.append(f"{locale}: the English text changed since the translation of {listed(changed)}")
    if unrecorded:
        found.append(f"{locale}: no source text recorded for {listed(unrecorded)}")
    if stale:
        found.append(f"{locale}: source text recorded for removed keys {listed(stale)}")
    return found


def telemetry_problems_of(locale: str) -> list[str]:
    english = english_telemetry()
    texts = load_telemetry(locale)
    missing = sorted(set(english) - set(texts))
    extra = sorted(set(texts) - set(english))
    repeated = repeated_titles(texts)
    found = []
    if missing:
        found.append(f"{locale}: no translation of {listed(missing)}")
    if extra:
        found.append(f"{locale}: a translation of {listed(extra)}, which the telemetry catalog has none of")
    if repeated:
        found.append(f"{locale}: one title names several telemetry fields: {listed(repeated)}")
    return found


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--accept", nargs="*", metavar="LOCALE")
    parser.add_argument("--keys", nargs="+", metavar="KEY")
    args = parser.parse_args()
    hashes = current_hashes()
    locales = translated_locales()
    if args.accept is not None:
        unknown = sorted(set(args.accept) - set(locales)) + sorted(set(args.keys or []) - set(hashes))
        if unknown:
            sys.exit(f"translations: no such locale or key {', '.join(unknown)}")
        accept(args.accept or locales, hashes, args.keys)
        return
    problems = [
        problem
        for locale in locales
        for problem in [*telemetry_problems_of(locale), *problems_of(locale, hashes)]
    ]
    if problems:
        print("\n".join(problems))
        sys.exit(
            "translations: update these messages in i18n/<locale>.json, then run "
            "python3 tools/check_translations.py --accept <locale> --keys <key> ..."
        )
    print(f"translations: {len(hashes)} messages in {len(locales)} locales match their English source")


if __name__ == "__main__":
    main()
