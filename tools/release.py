#!/usr/bin/env python3
from __future__ import annotations

import argparse
import datetime
import json
import re
import subprocess
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from tools.codegen.telemetry_catalog import RELEASED_IDS_SOURCE, RELEASED_SCHEMAS_SOURCE, SCHEMA_SOURCE
from tools.codegen.telemetry_catalog.catalog import load_catalog, load_simhub_mappings
from tools.codegen.telemetry_catalog.released import (
    load_released,
    release_key,
    unrecorded,
    validate_released_forms,
    wire_forms,
)
from tools.check_changelog import board_changes_problem
from tools.previous_release import previous_release_tag, tag_exists

CHANGELOG = ROOT / "CHANGELOG.md"
PACKAGE = ROOT / "configurator" / "package.json"
PLUGIN_PROJECT = ROOT / "simhub" / "plugin" / "Pitrig.SimHub" / "Pitrig.SimHub.csproj"
FIRMWARE_VERSION = ROOT / "firmware" / "version.txt"
WORKFLOW = ".github/workflows/build.yml"
BUG_REPORT = ROOT / ".github" / "ISSUE_TEMPLATE" / "bug_report.yml"

VERSION_TEXT = re.compile(r"\d+\.\d+\.\d+")
PACKAGE_VERSION = re.compile(r'^  "version": "([^"]+)",$', re.MULTILINE)
PLUGIN_VERSION = re.compile(r"<Version>([^<]+)</Version>")
BUG_REPORT_VERSIONS = re.compile(r"placeholder: configurator (\S+), firmware (\S+), schema (\d+)")
FIRMWARE_CONTAINER = re.compile(r"container: (espressif/idf:\S+)")
UNRELEASED = re.compile(r"^## Unreleased\n", re.MULTILINE)
HEADING = re.compile(r"^## (\S+) — (\S+) — firmware (\S+)$", re.MULTILINE)
PREPARE = "python3 tools/release.py prepare <version>"


def fail(message: str) -> None:
    print(f"release error: {message}", file=sys.stderr)
    raise SystemExit(1)


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def write(path: Path, text: str) -> None:
    path.write_text(text, encoding="utf-8", newline="\n")


def json_text(data: dict[str, Any]) -> str:
    return json.dumps(data, indent=1, ensure_ascii=False) + "\n"


def replace_one(pattern: re.Pattern[str], text: str, replacement: str, path: Path) -> str:
    if len(pattern.findall(text)) != 1:
        fail(f"{path.relative_to(ROOT)} must hold exactly one match of {pattern.pattern}")
    return pattern.sub(lambda _: replacement, text, count=1)


def schema_version() -> int:
    return json.loads(read(SCHEMA_SOURCE))["schema_version"]


def versions() -> dict[str, Any]:
    package = PACKAGE_VERSION.search(read(PACKAGE))
    plugin = PLUGIN_VERSION.search(read(PLUGIN_PROJECT))
    report = BUG_REPORT_VERSIONS.search(read(BUG_REPORT))
    return {
        "configurator": package.group(1) if package else None,
        "plugin": plugin.group(1) if plugin else None,
        "firmware": read(FIRMWARE_VERSION).strip(),
        "schema": schema_version(),
        "bug_report": report.groups() if report else None,
    }


def sent_fields() -> dict[str, tuple[str, dict[str, Any]]]:
    document, sent = load_catalog()
    _, mappings = load_simhub_mappings(document, sent)
    validate_released_forms(document, mappings)
    names = {field["wire_id"]: field["name"] for field in document["_all"]}
    forms = wire_forms(document, mappings)
    return {identifier: (names[identifier], form) for identifier, form in forms.items()}


def section_body(text: str, start: int) -> str:
    end = text.find("\n## ", start)
    return text[start : end if end >= 0 else len(text)]


def has_lead(body: str) -> bool:
    for line in body.splitlines():
        if line.strip():
            return not line.startswith(("**", "- ", "#", "|"))
    return False


def changelog_problems(text: str, version: str, firmware: str) -> list[str]:
    if UNRELEASED.search(text):
        return ["CHANGELOG.md still has an Unreleased section"]
    newest = HEADING.search(text)
    if not newest or newest.group(1) != version or newest.group(3) != firmware:
        return [f"the newest CHANGELOG.md heading must be '## {version} — <date> — firmware {firmware}'"]
    try:
        datetime.date.fromisoformat(newest.group(2))
    except ValueError:
        return [f"the CHANGELOG.md heading for {version} must give its date as YYYY-MM-DD"]
    if not has_lead(section_body(text, newest.end())):
        return [f"the CHANGELOG.md entry for {version} must open with its lead paragraph"]
    return []


def git_text(*arguments: str) -> str:
    result = subprocess.run(["git", *arguments], cwd=ROOT, capture_output=True, text=True)
    if result.returncode:
        fail(f"git {' '.join(arguments)}: {result.stderr.strip()}")
    return result.stdout


def firmware_container(workflow: str) -> list[str]:
    return FIRMWARE_CONTAINER.findall(workflow)


def firmware_change_since(tag: str) -> str | None:
    if git_text("diff", "--name-only", tag, "--", "firmware", ":!firmware/tests"):
        return "firmware/"
    if firmware_container(git_text("show", f"{tag}:{WORKFLOW}")) != firmware_container(read(ROOT / WORKFLOW)):
        return f"the firmware container of {WORKFLOW}"
    return None


def firmware_problems(firmware: str) -> list[str]:
    tag = previous_release_tag()
    if tag is None or git_text("show", f"{tag}:firmware/version.txt").strip() != firmware:
        return []
    changed = firmware_change_since(tag)
    if changed is None:
        return []
    return [f"{changed} changed since {tag}, which ships firmware {firmware} too: raise firmware/version.txt"]


def problems() -> list[str]:
    current = versions()
    version, firmware, schema = current["configurator"], current["firmware"], current["schema"]
    found = []
    if current["plugin"] != version:
        found.append(f"the plugin's <Version> is {current['plugin']}, the configurator's {version}")
    if current["bug_report"] != (version, firmware, str(schema)):
        found.append(f"the bug report form must name configurator {version}, firmware {firmware}, schema {schema}")
    found += changelog_problems(read(CHANGELOG), version, firmware)
    unreadable = board_changes_problem()
    if unreadable:
        found.append(unreadable)
    found += firmware_problems(firmware)
    if str(schema) not in json.loads(read(RELEASED_SCHEMAS_SOURCE)):
        found.append(f"configuration schema {schema} is not in {RELEASED_SCHEMAS_SOURCE.relative_to(ROOT)}")
    released = load_released()
    missing = sorted(i for i, (_, form) in sent_fields().items() if unrecorded(released.get(i), form))
    if missing:
        found.append(f"wire ids or codes not recorded in {RELEASED_IDS_SOURCE.relative_to(ROOT)}: {', '.join(missing)}")
    return found


def choose_firmware(version: str, given: str | None, newest: re.Match[str] | None) -> tuple[str, str]:
    if given is not None:
        return given, "given"
    if newest is None:
        return version, "the first release"
    tag = f"v{newest.group(1)}"
    if not tag_exists(tag):
        fail(f"cannot compare firmware/ with the tag {tag}; pass --firmware")
    changed = firmware_change_since(tag)
    if changed is None:
        return read(FIRMWARE_VERSION).strip(), f"firmware/ did not change since {tag}"
    return version, f"{changed} changed since {tag}"


def released_ids(version: str) -> tuple[dict[str, dict[str, Any]], list[str]]:
    released = load_released()
    recorded = []
    for identifier, (name, form) in sent_fields().items():
        entry = released.get(identifier)
        if not unrecorded(entry, form):
            continue
        released[identifier] = {**(entry or {"name": name, "since": version}), **form}
        recorded.append(identifier)
    return dict(sorted(released.items())), sorted(recorded)


def prepare(version: str, given_firmware: str | None, date: str) -> None:
    if not VERSION_TEXT.fullmatch(version):
        fail(f"{version} is not a version such as 0.7.0")
    try:
        datetime.date.fromisoformat(date)
    except ValueError:
        fail(f"{date} is not a date such as 2026-12-14")
    text = read(CHANGELOG)
    newest = HEADING.search(text)
    if newest and release_key(version) <= release_key(newest.group(1)):
        fail(f"{version} is not newer than {newest.group(1)}, the newest release in CHANGELOG.md")
    unreleased = UNRELEASED.search(text)
    if not unreleased or not has_lead(section_body(text, unreleased.end())):
        fail("CHANGELOG.md needs an Unreleased section that opens with its lead paragraph")
    firmware, reason = choose_firmware(version, given_firmware, newest)
    schema = schema_version()
    released, recorded = released_ids(version)
    schemas = json.loads(read(RELEASED_SCHEMAS_SOURCE))
    new_schema = str(schema) not in schemas
    schemas.setdefault(str(schema), version)
    report = f"placeholder: configurator {version}, firmware {firmware}, schema {schema}"
    edits = {
        PACKAGE: replace_one(PACKAGE_VERSION, read(PACKAGE), f'  "version": "{version}",', PACKAGE),
        PLUGIN_PROJECT: replace_one(
            PLUGIN_VERSION, read(PLUGIN_PROJECT), f"<Version>{version}</Version>", PLUGIN_PROJECT
        ),
        FIRMWARE_VERSION: firmware + "\n",
        BUG_REPORT: replace_one(BUG_REPORT_VERSIONS, read(BUG_REPORT), report, BUG_REPORT),
        CHANGELOG: text[: unreleased.start()]
        + f"## {version} — {date} — firmware {firmware}\n"
        + text[unreleased.end() :],
        RELEASED_IDS_SOURCE: json_text(released),
        RELEASED_SCHEMAS_SOURCE: json_text(dict(sorted(schemas.items(), key=lambda item: int(item[0])))),
    }
    for path, content in edits.items():
        write(path, content)
    left = problems()
    if left:
        fail("prepared, but the release is still incomplete:\n- " + "\n- ".join(left))
    print(f"Prepared {version}: configurator and plugin {version}, firmware {firmware} ({reason}).")
    print(f"Schema {schema} {'added to' if new_schema else 'already in'} the released schemas.")
    print(f"Recorded {len(recorded)} wire ids: {', '.join(recorded) or 'none'}.")
    print(
        f'Next: review git diff, commit it as "chore(release): {version}", merge main into '
        "release and push it, then publish the draft release CI makes."
    )


def check() -> None:
    found = problems()
    if found:
        fail(f"the release is not prepared; run {PREPARE} on main:\n- " + "\n- ".join(found))
    print(f"release {versions()['configurator']} is prepared")


def main() -> None:
    parser = argparse.ArgumentParser()
    commands = parser.add_subparsers(dest="command", required=True)
    preparing = commands.add_parser("prepare")
    preparing.add_argument("version")
    preparing.add_argument("--firmware")
    preparing.add_argument("--date", default=datetime.date.today().isoformat())
    commands.add_parser("check")
    args = parser.parse_args()
    if args.command == "prepare":
        prepare(args.version, args.firmware, args.date)
    else:
        check()


if __name__ == "__main__":
    main()
