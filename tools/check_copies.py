#!/usr/bin/env python3
from __future__ import annotations

import json
import re

from board_copies import ROOT, Board, Unreadable, matrix, one, profiles, read, registry, schema_boards
from track_map_copies import FACTS, track_map_codec

CONSTANTS = [
    ("image package", "firmware/services/image_assets/include/image_asset_service.hpp", r"kFormatVersion = (\d+);",
     "configurator/src/shared/image-assets.ts", r"export const IMAGE_PACKAGE_FORMAT_VERSION = (\d+)"),
    ("oldest image package", "firmware/services/image_assets/include/image_asset_service.hpp",
     r"kMinimumFormatVersion = (\d+);", "configurator/src/shared/image-assets.ts",
     r"export const MINIMUM_IMAGE_PACKAGE_FORMAT_VERSION = (\d+)"),
    ("font package", "firmware/services/font_assets/include/font_asset_service.hpp", r"kFormatVersion = (\d+);",
     "configurator/src/main/font-assets/font-package.ts", r"const FORMAT_VERSION = (\d+)"),
    ("firmware package", "firmware/services/firmware_update/include/firmware_update_service.hpp",
     r"kFormatVersion = (\d+);", "configurator/src/shared/firmware-update.ts",
     r"export const FIRMWARE_FORMAT_VERSION = (\d+)"),
    ("largest sprite frame count", "firmware/services/image_contract/include/image_asset_types.hpp",
     r"kMaximumSpriteFrames = (\d+);", "configurator/src/shared/configuration-schema.ts",
     r"export const MAXIMUM_SPRITE_FRAMES = (\d+)"),
    ("largest image side", "firmware/services/image_contract/include/image_asset_types.hpp",
     r"kMaximumImageDimension = (\d+);", "configurator/src/shared/image-assets.ts",
     r"export const MAXIMUM_IMAGE_DIMENSION = (\d+)"),
    ("font family count", "firmware/services/font_contract/include/font_asset_types.hpp",
     r"kMaximumFamilies = (\d+);", "configurator/src/shared/font-assets.ts",
     r"export const MAXIMUM_FONT_FAMILIES = (\d+)"),
    ("largest font size", "firmware/services/font_contract/include/font_asset_types.hpp",
     r"kMaximumFontSizePx = (\d+);", "configurator/src/shared/font-assets.ts",
     r"export const MAXIMUM_FONT_SIZE_PX = (\d+)"),
    ("font family id capacity", "firmware/services/font_contract/include/font_asset_types.hpp",
     r"kFamilyIdCapacity = (\d+);", "configurator/src/shared/font-assets.ts",
     r"FONT_FAMILY_PATTERN = /\^\[a-z0-9_-\]\{1,(\d+)\}\$/", 1),
    ("number decimals", "firmware/utils/transformers/number_transform/include/number_transform.hpp",
     r"kMaximumDecimals = (\d+);", "configurator/src/shared/value-transform.ts",
     r"export const MAXIMUM_TRANSFORM_DECIMALS = (\d+)"),
    ("number significant digits", "firmware/utils/transformers/number_transform/include/number_transform.hpp",
     r"kMaximumSignificantDigits = (\d+);", "configurator/src/shared/validate/transforms.ts",
     r"const MAXIMUM_SIGNIFICANT_DIGITS = (\d+)"),
]
TIME_FORMATS = "firmware/utils/transformers/time_transform/include/time_transform.hpp"
BUG_REPORT = ".github/ISSUE_TEMPLATE/bug_report.yml"
NO_BOARD = "Not board specific"
PLUGIN_BOARDS = "simhub/plugin/Pitrig.SimHub/Ui/Status/BoardModel.cs"
BOARD_NAMES = "configurator/src/shared/board-names.ts"
LINKS = {"uart": "uart", "native_usb": "native_usb_cdc"}
INDICATOR_EDITOR = "configurator/src/renderer/src/features/configuration/inspector/widgets/indicator-editor.tsx"
PREVIEW_THEME = "configurator/src/renderer/src/features/configuration/preview/preview-theme.ts"
COLOURS = [
    (PREVIEW_THEME, r"DEFAULT_TEXT_COLOR = '#(\w{6})'", "WidgetValueStyle", "color"),
    (PREVIEW_THEME, r"DEFAULT_TEXT_COLOR = '#(\w{6})'", "WidgetTitleStyle", "color"),
    (PREVIEW_THEME, r"DEFAULT_BORDER_COLOR = '#(\w{6})'", "WidgetBorder", "color"),
    (PREVIEW_THEME, r"DEFAULT_FILL_COLOR = '#(\w{6})'", "BarWidgetConfiguration", "fill_color"),
    (INDICATOR_EDITOR, r"segment\.color \?\? '#(\w{6})'", "IndicatorSegment", "color"),
    (INDICATOR_EDITOR, r"previous\?\.color \?\? '#(\w{6})'", "IndicatorSegment", "color"),
]


def differs(what: str, left: object, right: object, problems: list[str]) -> None:
    if left != right:
        problems.append(f"{what}: {left} against {right}")


def board_lists(boards: list[Board], problems: list[str]) -> None:
    ids = {board.id: board for board in boards}
    differs("BoardId in the schema against the firmware matrix of build.yml", sorted(schema_boards()), sorted(ids), problems)
    budget = json.loads(read("tools/memory_budget.json"))["boards"]
    differs("tools/memory_budget.json boards", sorted(budget), sorted(board.release for board in boards), problems)
    kconfig = set(re.findall(r"^config (PITRIG_FACTORY_BOARD_\w+)$", read("firmware/utils/pitrig_config/Kconfig"), re.M))
    differs("Kconfig factory boards", sorted(kconfig), sorted(f"PITRIG_FACTORY_BOARD_{id.upper()}" for id in ids), problems)
    notes = dict(re.findall(r'\("([^"]+)", "([^"]+)"\)', read("tools/release_notes.py")))
    form = one(r"label: Board\n\s+options:\n((?:\s+- .+\n)+)", read(BUG_REPORT), BUG_REPORT)
    named = re.findall(r"- (.+)", form)
    differs(f"boards in {BUG_REPORT} against tools/release_notes.py", named, [*notes.values(), NO_BOARD], problems)
    scopes = dict(re.findall(r"^  '([^']+)': '(\w+)'", read("configurator/electron.vite.changelog.ts"), re.M))
    install = {match[0]: match[1:] for match in re.findall(r"^  (\w+): \{\n    chip: '(\w+)',\n    release: '([^']+)',\n    link: '(\w+)'", read("configurator/src/shared/first-install.ts"), re.M)}
    tasks = read(".vscode/tasks.json")
    facts = registry()
    differs("boards in board_registry.cpp", sorted(facts), sorted(ids), problems)
    for board in boards:
        config = f"PITRIG_FACTORY_BOARD_{board.id.upper()}"
        differs(f"tools/memory_budget.json {board.release}", budget.get(board.release, {}).get("sdkconfig"), config, problems)
        own = board.defaults.split(";")[-1]
        path = ROOT / "firmware" / own
        if not path.exists() or f"CONFIG_{config}=y" not in path.read_text(encoding="utf-8"):
            problems.append(f"firmware/{own} does not select CONFIG_{config}=y")
        if f"-B build-{board.directory} " not in tasks or f'SDKCONFIG_DEFAULTS=\\"{board.defaults}\\"' not in tasks:
            problems.append(f".vscode/tasks.json has no build-{board.directory} task with {board.defaults}")
        display = notes.get(board.release)
        if display is None:
            problems.append(f"tools/release_notes.py BOARDS has no {board.release}")
        else:
            differs(f"electron.vite.changelog.ts scope '{display}'", scopes.get(display), board.id, problems)
        differs(f"first-install.ts {board.id} chip and release", install.get(board.id, (None, None))[:2],
                (board.target, board.release), problems)
        if board.id in facts:
            if facts[board.id]["config"]:
                differs(f"board_registry.cpp {board.id} sdkconfig", facts[board.id]["config"], config, problems)
            link = install.get(board.id, (None, None, None))[2]
            differs(f"first-install.ts {board.id} link", LINKS.get(link), facts[board.id]["default_transport"], problems)
    display_boards = re.findall(r"'(\w+)'", one(r"DISPLAY_BOARDS: readonly PitrigBoardId\[\] = \[([^\]]*)\]",
                                                  read("configurator/src/shared/firmware-changes.ts"), "DISPLAY_BOARDS"))
    differs("DISPLAY_BOARDS in firmware-changes.ts", sorted(display_boards),
            sorted(id for id, fact in facts.items() if fact["display"] != (0, 0)), problems)


def board_facts(problems: list[str]) -> None:
    facts = registry()
    copies = profiles()
    transport = read("configurator/src/shared/validate/transport.ts")
    pins = (int(one(r"UART_TX_PIN = (\d+)", transport, "UART_TX_PIN")), int(one(r"UART_RX_PIN = (\d+)", transport, "UART_RX_PIN")))
    differs("BOARD_PROFILES boards against board_registry.cpp", sorted(copies), sorted(facts), problems)
    for board in sorted(set(facts) & set(copies)):
        fact, copy = facts[board], copies[board]
        for key in ("display", "panels", "pins", "uart", "usb", "keys", "baud"):
            differs(f"BOARD_PROFILES.{board} {key} against board_registry.cpp", copy[key], fact[key], problems)
        if fact["uart"]:
            differs(f"UART pins of {board} in transport.ts against board_registry.cpp", pins, fact["uart_pins"], problems)
        transport_id = "native_usb_cdc" if copy["usb"] else "uart"
        differs(f"default transport of {board}, as the configurator works it out", transport_id, fact["default_transport"], problems)


def board_shape(display: tuple[int, int]) -> str:
    if display == (0, 0):
        return "Bare"
    return "Square" if display[0] == display[1] else "Wide"


def plugin_boards(problems: list[str]) -> None:
    drawn = re.findall(r'\{ "(\w+)", new BoardModel\("([^"]+)", BoardShape\.(\w+)\) \}', read(PLUGIN_BOARDS))
    names = dict(re.findall(r"^  (\w+): '([^']+)'", read(BOARD_NAMES), re.M))
    differs(f"board names in {PLUGIN_BOARDS} against {BOARD_NAMES}", {id: name for id, name, _ in drawn}, names, problems)
    differs(f"board shapes in {PLUGIN_BOARDS} against the displays in board_registry.cpp", {id: shape for id, _, shape in drawn},
            {id: board_shape(fact["display"]) for id, fact in registry().items()}, problems)


def constants(problems: list[str]) -> None:
    for name, firmware, firmware_pattern, configurator, configurator_pattern, *extra in CONSTANTS:
        differs(f"{name} in {configurator} against {firmware}",
                int(one(configurator_pattern, read(configurator), configurator)) + sum(extra),
                int(one(firmware_pattern, read(firmware), firmware)), problems)
    body = one(r"enum class Format : std::uint8_t \{([^}]*)\}", read(TIME_FORMATS), TIME_FORMATS)
    schema = json.loads(read("configuration/configuration_schema.json"))
    differs(f"time formats in {TIME_FORMATS}, in order, against the schema's TimeFormat",
            re.findall(r"(\w+),", body), schema["enums"]["TimeFormat"]["json_values"], problems)


def hand_colours(problems: list[str]) -> None:
    structs = json.loads(read("configuration/configuration_schema.json"))["structs"]
    for path, pattern, struct, name in COLOURS:
        fields = structs.get(struct, {}).get("fields", [])
        default = next((field.get("default") for field in fields if field["name"] == name), None)
        differs(f"{struct}.{name} in {path} against its default in the schema",
                "#" + one(pattern, read(path), path).upper(), str(default).upper().replace("0X", "#"), problems)


def idf_version(problems: list[str]) -> None:
    differs("ESP-IDF version in tools/idf-env.sh against the firmware container of build.yml",
            one(r"^_pitrig_idf_wanted=(v[\d.]+)$", read("tools/idf-env.sh"), "tools/idf-env.sh"),
            one(r"container: espressif/idf:(v[\d.]+)@", read(".github/workflows/build.yml"), "build.yml"), problems)


def main() -> None:
    problems: list[str] = []
    try:
        boards = matrix()
        board_lists(boards, problems)
        board_facts(problems)
        plugin_boards(problems)
        constants(problems)
        track_map_codec(problems)
        hand_colours(problems)
        idf_version(problems)
    except Unreadable as error:
        problems.append(f"cannot read a copy, so nothing was compared: {error}")
    if problems:
        print("\n".join(problems))
        raise SystemExit(1)
    print(f"copies: {len(boards)} boards, their facts, {len(CONSTANTS)} constants, the time formats, "
          f"{len(FACTS)} track map codec facts, {len(COLOURS)} hand-written colours and the ESP-IDF version agree")


if __name__ == "__main__":
    main()
