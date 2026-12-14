from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REGISTRY = "firmware/platform/board_registry/src/board_registry.cpp"
PROFILES = "configurator/src/shared/device.ts"


class Unreadable(Exception):
    pass


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def one(pattern: str, text: str, what: str, default: str | None = None) -> str:
    found = re.findall(pattern, text, re.MULTILINE)
    if len(found) == 1:
        return found[0]
    if not found and default is not None:
        return default
    raise Unreadable(f"{what}: expected one match of {pattern!r}, found {len(found)}")


def optional(pattern: str, text: str, token: str, what: str, default: str) -> str:
    return one(pattern, text, what) if token in text else default


def numbers(text: str) -> list[int]:
    return [int(part) for part in re.findall(r"\d+", text.replace("'", "").replace("_", ""))]


@dataclass(frozen=True)
class Board:
    release: str
    id: str
    directory: str
    target: str
    defaults: str


def matrix() -> list[Board]:
    pattern = (
        r"- board: (\S+)\n\s+id: (\S+)\n\s+directory: (\S+)\n\s+target: (\S+)\n\s+defaults: (\S+)\n"
    )
    boards = [Board(*match) for match in re.findall(pattern, read(".github/workflows/build.yml"))]
    if not boards:
        raise Unreadable("no board in the firmware matrix of .github/workflows/build.yml")
    return boards


def schema_boards() -> list[str]:
    schema = json.loads(read("configuration/configuration_schema.json"))
    return schema["enums"]["BoardId"]["json_values"]


def block(text: str, start: str, what: str) -> str:
    begin = text.find(start)
    if begin < 0:
        raise Unreadable(f"{what}: no {start!r}")
    end = text.find("\n}", begin)
    return text[begin : end if end >= 0 else len(text)]


def registry() -> dict[str, dict[str, object]]:
    text = block(read(REGISTRY), "const BoardDefinition& factory_board()", REGISTRY)
    found: dict[str, dict[str, object]] = {}
    segments = re.findall(r"^#(?:(?:el)?if CONFIG_(PITRIG_FACTORY_BOARD_\w+)|else)\n(.*?)(?=^#)", text, re.S | re.M)
    for config, body in segments:
        board = one(r"\.id = configuration::BoardId::(\w+)", body, f"{REGISTRY} {config or '#else'}")
        found[board] = {
            "config": config,
            "display": (
                int(one(r"\.width = ([\d']+)", body, f"{REGISTRY} {board} width").replace("'", "")),
                int(one(r"\.height = ([\d']+)", body, f"{REGISTRY} {board} height").replace("'", "")),
            ),
            "panels": panels(optional(r"panel_count\(\s*display::drivers::(\w+)::get\(\)\)", body, "panel_count", board, "")),
            "pins": numbers(one(r"\.pins = \{([^}]*)\}", body, f"{REGISTRY} {board} pins")),
            "uart": one(r"\.uart_supported = (true|false)", body, board) == "true",
            "usb": one(r"\.native_usb_cdc_supported = (true|false)", body, board) == "true",
            "uart_pins": (
                int(one(r"\.uart_tx_pin = (\d+)", body, board)),
                int(one(r"\.uart_rx_pin = (\d+)", body, board)),
            ),
            "default_transport": one(r"\.default_transport = configuration::TelemetryTransportId::(\w+)", body, board),
            "keys": keys(optional(r"\.key_count = input::drivers::(\w+)::get\(\)\.keys\.count", body, "key_count", board, "")),
            "baud": int(optional(r'\\?"baud_rate\\?":(\d+)', body, "baud_rate", board, "0")) or None,
        }
    if not found:
        raise Unreadable(f"no board in {REGISTRY}")
    return found


def panels(driver: str) -> int:
    if not driver:
        return 1
    path = f"firmware/drivers/{driver}/src/display_driver.cpp"
    return block(read(path), "const driver::Panel kPanels[]", path).count("{.color_profile")


def keys(driver: str) -> int:
    if not driver:
        return 0
    path = f"firmware/drivers/{driver}/src/input_driver.cpp"
    text = read(path)
    name = one(r"\.count = static_cast<std::uint8_t>\((\w+)\.size\(\)\)", text, path)
    return int(one(rf"std::array<\w+, (\d+)> {name}\{{", text, path))


def profiles() -> dict[str, dict[str, object]]:
    text = block(read(PROFILES), "export const BOARD_PROFILES", PROFILES)
    found: dict[str, dict[str, object]] = {}
    for board, body in re.findall(r"^  (\w+): \{\n(.*?)^  \}", text, re.M | re.S):
        display = re.search(r"display: \{ width: (\d+), height: (\d+)", body)
        panel_list = re.search(r"displayPanels: \[([^\]]*)\]", body)
        found[board] = {
            "display": (int(display[1]), int(display[2])) if display else (0, 0),
            "panels": panel_list[1].count("'") // 2 if panel_list else 1,
            "pins": numbers(one(r"pins: \[([^\]]*)\]", body, f"{PROFILES} {board} pins")),
            "uart": one(r"uart: (true|false)", body, f"{PROFILES} {board}") == "true",
            "usb": one(r"nativeUsbCdc: (true|false)", body, f"{PROFILES} {board}") == "true",
            "keys": int(optional(r"keys: (\d+)", body, "keys", board, "0")),
            "baud": int(optional(r"telemetryUartBaudRate: ([\d_]+)", body, "telemetryUartBaudRate", board, "0")
                        .replace("_", "")) or None,
        }
    if not found:
        raise Unreadable(f"no board in BOARD_PROFILES of {PROFILES}")
    return found
