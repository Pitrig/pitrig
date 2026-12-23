from __future__ import annotations

import argparse

from ..common import write_or_check
from . import BASE_LOCALE, CATALOG_TARGET, LABEL, PLUGIN_PREFIX, PLUGIN_TARGET, TARGET
from .catalog import Message, load_catalog, load_telemetry
from .emit import catalog_json, catalog_ts, keys
from .emit_cs import plugin_cs
from .errors import fail
from .telemetry import emitted_telemetry


def configurator_messages(messages: dict[str, Message]) -> dict[str, Message]:
    return {key: message for key, message in messages.items() if not key.startswith(PLUGIN_PREFIX)}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()

    catalog = load_catalog()
    base = catalog[BASE_LOCALE]

    outputs = {TARGET / "ui-string-keys.ts": keys(configurator_messages(base))}
    outputs[TARGET / f"ui-strings-{BASE_LOCALE}.ts"] = catalog_ts(
        BASE_LOCALE, configurator_messages(base)
    )
    for locale, messages in catalog.items():
        if locale != BASE_LOCALE:
            outputs[CATALOG_TARGET / f"ui-strings-{locale}.json"] = catalog_json(
                locale, configurator_messages(messages), emitted_telemetry(load_telemetry(locale))
            )
    outputs[PLUGIN_TARGET] = plugin_cs(catalog)
    write_or_check(outputs, args.check, LABEL, fail)

    parameterised = sum(1 for message in base.values() if message.parameters)
    plural = sum(1 for message in base.values() if message.plural)
    locales = ", ".join(sorted(catalog))
    print(
        f"ui strings: {len(base)} keys, {parameterised} parameterised, "
        f"{plural} plural, locales {locales}"
    )


if __name__ == "__main__":
    main()
