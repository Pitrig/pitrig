#!/usr/bin/env python3
from __future__ import annotations

import json
import re
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any

LICENCE_FILE = re.compile(r"(licen[cs]e|copying|notice)([._-].*)?", re.IGNORECASE)
LINKED_OBJECT = re.compile(r"^(\S+\.a)\(([^)]+)\)", re.MULTILINE)
RULE = "=" * 80


def fail(message: str) -> None:
    print(f"firmware notices error: {message}", file=sys.stderr)
    raise SystemExit(1)


def linked_archives(build: Path) -> dict[str, set[str]]:
    path = build / "pitrig.map"
    if not path.is_file():
        fail(f"{path} is missing: build the firmware first")
    archives: dict[str, set[str]] = defaultdict(set)
    for archive, member in LINKED_OBJECT.findall(path.read_text(encoding="utf-8", errors="replace")):
        archives[archive].add(member)
    if not archives:
        fail(f"{path} names no linked archive")
    return archives


def licences_from(folder: Path, top: Path) -> set[Path]:
    folders = [candidate for candidate in (folder, *folder.parents) if candidate.is_relative_to(top)]
    return {
        path
        for candidate in folders
        if candidate.is_dir()
        for path in candidate.iterdir()
        if path.is_file() and LICENCE_FILE.fullmatch(path.name)
    }


def component_licences(component: dict[str, Any], inner: Path, members: set[str], idf: Path) -> set[Path]:
    folder = Path(component["dir"])
    top = idf if folder.is_relative_to(idf) else folder
    sources = {Path(source) for source in component["sources"] if f"{Path(source).name}.obj" in members}
    found = set()
    for start in {folder / inner, *(source.parent for source in sources)}:
        found |= licences_from(start, top)
    if not found:
        fail(f"{folder} is linked into the firmware and has no licence file")
    return found


def title(path: Path, idf: Path, firmware: Path) -> str:
    if path.is_relative_to(idf):
        return f"ESP-IDF {path.relative_to(idf)}"
    return str(path.relative_to(firmware)).removeprefix("managed_components/")


def firmware_licences(build: Path) -> dict[str, Path]:
    project = json.loads((build / "project_description.json").read_text(encoding="utf-8"))
    components = project["build_component_info"]
    idf, firmware = Path(project["idf_path"]), Path(project["project_path"])
    found = {idf / "docs" / "en" / "COPYRIGHT.rst"}
    for archive, members in linked_archives(build).items():
        path = Path(archive)
        if path.is_relative_to(idf):
            found |= licences_from(path.parent, idf)
        elif path.parts[0] == "esp-idf":
            component = components[path.parts[1]]
            folder = Path(component["dir"])
            if folder.is_relative_to(idf) or folder.is_relative_to(firmware / "managed_components"):
                found |= component_licences(component, Path(*path.parts[2:-1]), members, idf)
            else:
                found |= set(folder.rglob("LICENSE.txt"))
    return {title(path, idf, firmware): path for path in sorted(found)}


def notices(licences: dict[str, Path]) -> str:
    titles: dict[str, list[str]] = defaultdict(list)
    for title, path in licences.items():
        titles[path.read_text(encoding="utf-8", errors="replace").strip()].append(title)
    return "\n".join(f"{RULE}\n{'\n'.join(names)}\n{RULE}\n\n{text}\n" for text, names in titles.items())


def main() -> None:
    if len(sys.argv) != 3:
        fail("usage: tools/firmware_notices.py <build directory> <output file>")
    licences = firmware_licences(Path(sys.argv[1]))
    Path(sys.argv[2]).write_text(notices(licences), encoding="utf-8", newline="\n")
    print(f"firmware notices: {len(licences)} licence files of the linked components")


if __name__ == "__main__":
    main()
