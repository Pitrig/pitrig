#!/usr/bin/env python3

import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FIRMWARE = ROOT / "firmware"
DEBUG_TREE = FIRMWARE / "debug"
ALLOWLIST = ROOT / "tools" / "debug_hooks.json"

SOURCE_SUFFIXES = {".c", ".h", ".cpp", ".hpp"}
BUILD_PREFIX = "build"
ALIAS_HEADER = "utils/pitrig_config/include/pitrig_features.hpp"
HOOK = re.compile(
    r"PITRIG_DEBUG_OVERLAY\b|PITRIG_LAYOUT_DEBUG\b|PITRIG_DEBUG\b"
)


def fail(message: str) -> None:
    print(f"debug isolation error: {message}", file=sys.stderr)
    raise SystemExit(1)


def production_sources() -> list[Path]:
    sources = []
    for path in sorted(FIRMWARE.rglob("*")):
        if path.suffix not in SOURCE_SUFFIXES or not path.is_file():
            continue
        relative = path.relative_to(FIRMWARE)
        if relative.parts[0].startswith(BUILD_PREFIX):
            continue
        if relative.parts[0] in {"managed_components", "debug"}:
            continue
        if relative.as_posix() == ALIAS_HEADER:
            continue
        sources.append(path)
    return sources


DIRECTIVE = re.compile(r"\s*#\s*(\w+)")


def directive(line: str) -> str:
    match = DIRECTIVE.match(line)
    return match.group(1) if match else ""


def guarded_lines(text: str) -> int:
    count = 0
    depth = 0
    for line in text.splitlines():
        keyword = directive(line)
        if depth:
            if keyword.startswith("if"):
                depth += 1
            elif keyword == "endif":
                depth -= 1
                if depth == 0:
                    continue
            if depth == 1 and keyword in {"else", "elif", "elifdef", "elifndef"}:
                continue
            if line.strip():
                count += 1
        elif keyword.startswith(("if", "elif")) and HOOK.search(line):
            depth = 1
        elif HOOK.search(line):
            count += 1
    return count


def collect() -> dict[str, int]:
    hooks: dict[str, int] = {}
    for path in production_sources():
        text = path.read_text(encoding="utf-8", errors="replace")
        count = guarded_lines(text)
        if count:
            hooks[path.relative_to(ROOT).as_posix()] = count
    return hooks


def describe(hooks: dict[str, int]) -> str:
    return json.dumps({"hooks": hooks}, indent=1) + "\n"


def report(current: dict[str, int], recorded: dict[str, int]) -> None:
    added = sorted(set(current) - set(recorded))
    removed = sorted(set(recorded) - set(current))
    changed = sorted(
        name
        for name in set(current) & set(recorded)
        if current[name] != recorded[name]
    )
    for name in added:
        print(f"  new debug hook in production code: {name} ({current[name]})")
    for name in removed:
        print(f"  debug hooks gone: {name}")
    for name in changed:
        print(f"  guarded lines changed: {name} {recorded[name]} -> {current[name]}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()

    if not DEBUG_TREE.is_dir():
        fail(f"{DEBUG_TREE} is missing")

    current = collect()
    content = describe(current)

    if args.check:
        if not ALLOWLIST.exists():
            fail(f"{ALLOWLIST} is missing; run the tool without --check")
        recorded = json.loads(ALLOWLIST.read_text(encoding="utf-8"))["hooks"]
        if recorded != current:
            report(current, recorded)
            fail("production debug hooks differ from the recorded set")
    else:
        ALLOWLIST.write_text(content, encoding="utf-8")

    files = len(current)
    total = sum(current.values())
    print(f"debug isolation: {total} guarded lines across {files} production files")


if __name__ == "__main__":
    main()
