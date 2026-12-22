#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from compatibility_report import SCHEMA, released, report
from previous_release import ROOT, previous_release_tag, release_tags

CONFIGURATOR = ROOT / "configurator"
PLUGIN_TESTS = ROOT / "simhub" / "tests"
CONTRACT_PATHS = ROOT / "tools" / "contract_paths.json"
REPORT_LINES = 30
LISTED_FILES = 8
CHANGE_SUBJECT = re.compile(r"^(feat|fix)(\([^)]*\))?!?:")


def python_step(name: str, *arguments: str) -> tuple[str, list[str], Path]:
    return name, [sys.executable, *arguments], ROOT


def steps(release: bool) -> list[tuple[str, list[str], Path]]:
    found = [
        python_step("dependencies pinned", "tools/check_pinned_dependencies.py"),
        python_step("code rules", "tools/check_code_rules.py"),
        python_step("generated contracts", "-m", "tools.codegen", "--check"),
        python_step("translations current", "tools/check_translations.py"),
        python_step("debug hooks", "tools/check_debug_isolation.py", "--check"),
        python_step("copies agree", "tools/check_copies.py"),
        python_step("doc links resolve", "tools/check_doc_links.py"),
        python_step("changelog readable", "tools/check_changelog.py"),
    ]
    if release:
        found.append(python_step("release prepared", "tools/release.py", "check"))
    return found + [
        ("configurator typecheck", ["pnpm", "run", "-s", "typecheck"], CONFIGURATOR),
        ("configurator lint", ["pnpm", "run", "-s", "lint"], CONFIGURATOR),
        ("configurator tests", ["pnpm", "run", "-s", "test"], CONFIGURATOR),
        ("plugin scenarios", ["dotnet", "run", "--project", str(PLUGIN_TESTS)], ROOT),
    ]


def record(note: str) -> None:
    with open(os.environ["PITRIG_TEST_NOTES"], "a", encoding="utf-8") as notes_file:
        notes_file.write(note + "\n")


def dotnet_sdk_missing() -> bool:
    if shutil.which("dotnet") is None:
        return True
    listed = subprocess.run(["dotnet", "--list-sdks"], capture_output=True, text=True)
    return listed.returncode != 0 or not listed.stdout.strip()


def run(name: str, command: list[str], cwd: Path) -> bool:
    if cwd == CONFIGURATOR and not (CONFIGURATOR / "node_modules").is_dir():
        print(f"FAIL {name}: run pnpm install in configurator first")
        return False
    if command[0] == "dotnet" and not os.environ.get("CI") and dotnet_sdk_missing():
        print(f"skip {name}: the .NET SDK is not installed")
        record(f"the {name} did not run: the .NET SDK is not installed")
        return True
    started = time.monotonic()
    try:
        result = subprocess.run(command, cwd=cwd, capture_output=True, text=True)
    except FileNotFoundError:
        print(f"FAIL {name}: {command[0]} is not installed")
        return False
    seconds = time.monotonic() - started
    if result.returncode == 0:
        print(f"ok   {name} ({seconds:.1f} s)")
        return True
    print(f"FAIL {name} ({seconds:.1f} s)")
    output = (result.stdout + result.stderr).rstrip().splitlines()
    print("\n".join(f"     {line}" for line in output[-REPORT_LINES:]))
    return False


def git(*arguments: str) -> str | None:
    result = subprocess.run(["git", *arguments], cwd=ROOT, capture_output=True, text=True)
    return result.stdout if result.returncode == 0 else None


def listed(items: list[str], separator: str = ", ") -> str:
    shown = separator.join(items[:LISTED_FILES])
    return shown if len(items) <= LISTED_FILES else f"{shown} and {len(items) - LISTED_FILES} more"


def contract_parts() -> dict[str, list[str]]:
    return json.loads(CONTRACT_PATHS.read_text(encoding="utf-8"))


def contract_paths_current() -> bool:
    present = (git("ls-files", "--cached", "--others", "--exclude-standard") or "").splitlines()
    gone = [
        prefix
        for prefixes in contract_parts().values()
        for prefix in prefixes
        if not any(path.startswith(prefix) for path in present)
    ]
    if gone:
        print(f"FAIL contract paths: {CONTRACT_PATHS.name} names what is no longer here: {', '.join(gone)}")
        return False
    print("ok   contract paths")
    return True


def contract_note(tag: str) -> str | None:
    changed = set((git("diff", "--name-only", "--no-renames", tag) or "").splitlines())
    changed |= set((git("ls-files", "--others", "--exclude-standard") or "").splitlines())
    parts: dict[str, list[str]] = {}
    for part, prefixes in contract_parts().items():
        files = sorted(path for path in changed if path.startswith(tuple(prefixes)))
        if files:
            parts[part] = files
    if not parts:
        return None
    files = sorted({path for files in parts.values() for path in files})
    return (
        f"the contract changed since {tag} in the {', '.join(parts)} ({listed(files)}); before "
        "the release, check the Compatibility mixes in AGENTS.md that involve them"
    )


def changelog_note(tag: str) -> str | None:
    log = git("log", "--format=%x00%h %s", "--name-only", f"{tag}..HEAD") or ""
    missing = []
    for entry in log.split("\0")[1:]:
        subject, *files = entry.strip().splitlines()
        if CHANGE_SUBJECT.match(subject.partition(" ")[2]) and "CHANGELOG.md" not in files:
            missing.append(subject)
    if not missing:
        return None
    return f"feat and fix commits since {tag} without a CHANGELOG.md line: {listed(missing)}"


def compatibility_note(tag: str) -> str | None:
    found = report(tag)
    if not found:
        return None
    return (
        f"the schema, the catalog or the protocol changed since {tag} ({listed(found, '; ')}); "
        "python3 tools/compatibility_report.py lists every change"
    )


def schema_of(tag: str) -> int | None:
    text = released(tag, SCHEMA)
    return json.loads(text).get("schema_version") if text else None


def same_schema_note(tag: str) -> str | None:
    schema = schema_of(tag)
    older = []
    for candidate in list(release_tags())[1:]:
        if schema is None or schema_of(candidate) != schema:
            break
        older.append(candidate)
    if not older:
        return None
    return (
        f"{listed(older)} also stored schema {schema}, which a board updated from them still holds, and the board "
        f"tests compare with {tag} only: run PITRIG_PREVIOUS_RELEASE=<tag> pnpm test in configurator for each"
    )


def notes() -> list[str]:
    tag = previous_release_tag()
    if tag is None:
        return ["the last release's tag is not in this checkout, so nothing was compared with it"]
    contract = contract_note(tag)
    found = (contract, contract and same_schema_note(tag), compatibility_note(tag), changelog_note(tag))
    return [note for note in found if note]


def found_by_tests(path: Path) -> list[str]:
    if not path.exists():
        return []
    return list(dict.fromkeys(line for line in path.read_text(encoding="utf-8").splitlines() if line))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--release", action="store_true")
    arguments = parser.parse_args()
    with tempfile.TemporaryDirectory() as folder:
        test_notes = Path(folder) / "notes.txt"
        os.environ["PITRIG_TEST_NOTES"] = str(test_notes)
        os.environ.setdefault("DOTNET_CLI_TELEMETRY_OPTOUT", "1")
        os.environ.setdefault("DOTNET_NOLOGO", "1")
        passed = [run(*step) for step in steps(arguments.release)] + [contract_paths_current()]
        found = notes() + found_by_tests(test_notes)
    annotation = "::warning::" if os.environ.get("GITHUB_ACTIONS") == "true" else "note: "
    for note in found:
        print(f"{annotation}{note}")
    if not all(passed):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
