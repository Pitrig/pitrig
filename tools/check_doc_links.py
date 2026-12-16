#!/usr/bin/env python3
from __future__ import annotations

import os
import re
import subprocess
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parent.parent
FENCE = re.compile(r"^\s*(```|~~~)")
CODE_SPAN = re.compile(r"(`+)[^`\n].*?\1")
INLINE_LINK = re.compile(r"\[(?:[^\[\]\n]|\n(?![ \t]*\n)|\[[^\[\]\n]*\])*\]\(\s*(<[^>]*>|(?:[^()\s]|\([^()\s]*\))+)"
                         r"(?:\s+(?:\"[^\"]*\"|'[^']*'|\([^()]*\)))?\s*\)")
REFERENCE = re.compile(r"^ {0,3}\[(?!\^)[^\]\n]+\]:[ \t]*(<[^>]*>|\S+)", re.M)
HEADING = re.compile(r"^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$")
HTML_ANCHOR = re.compile(r"<a\s+(?:name|id)=\"([^\"]+)\"")
EMPHASIS = re.compile(r"(?<!\w)(_{1,2})(?=\S)(.+?)(?<=\S)\1(?!\w)")
SCHEME = re.compile(r"^[a-zA-Z][a-zA-Z0-9+.-]*:")


def repository_paths() -> set[Path]:
    listed = subprocess.run(["git", "ls-files", "-z", "-co", "--exclude-standard"], cwd=ROOT,
                            capture_output=True, text=True, check=True)
    files = {ROOT / name for name in listed.stdout.split("\0") if name and (ROOT / name).is_file()}
    return files | {ROOT} | {folder for path in files for folder in path.parents if ROOT in folder.parents}


def prose_lines(text: str) -> list[tuple[int, str]]:
    lines = []
    fence = ""
    for number, line in enumerate(text.splitlines(), 1):
        opened = FENCE.match(line)
        if fence:
            if opened and opened.group(1) == fence:
                fence = ""
            continue
        if opened:
            fence = opened.group(1)
            continue
        lines.append((number, line))
    return lines


def slug(heading: str) -> str:
    parts = re.split(r"(`+[^`\n].*?`+)", heading)
    text = "".join(part.strip("`") if part.startswith("`") else EMPHASIS.sub(r"\2", part) for part in parts)
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"<[^>]+>", "", text).strip().lower()
    return re.sub(r"[^\w\- ]", "", text).replace(" ", "-")


def anchors(path: Path, cache: dict[Path, set[str]]) -> set[str]:
    if path not in cache:
        found: set[str] = set()
        seen: dict[str, int] = {}
        for _, line in prose_lines(path.read_text(encoding="utf-8")):
            found.update(anchor.lower() for anchor in HTML_ANCHOR.findall(line))
            heading = HEADING.match(line)
            if not heading:
                continue
            base = slug(heading.group(2))
            candidate = base
            while candidate in found:
                seen[base] = seen.get(base, 0) + 1
                candidate = f"{base}-{seen[base]}"
            found.add(candidate)
        cache[path] = found
    return cache[path]


def targets(text: str) -> list[tuple[int, str]]:
    bare = CODE_SPAN.sub(lambda span: re.sub(r"[^\n]", " ", span.group(0)), text)
    found = [*INLINE_LINK.finditer(bare), *REFERENCE.finditer(bare)]
    return [(bare.count("\n", 0, match.start(1)) + 1, match.group(1).strip("<>")) for match in found]


def broken(source: Path, target: str, known: set[Path], cache: dict[Path, set[str]]) -> str | None:
    location, _, anchor = target.partition("#")
    location = location.partition("?")[0]
    if location:
        base = ROOT if location.startswith("/") else source.parent
        path = Path(os.path.normpath(base / unquote(location).lstrip("/")))
        if path not in known:
            return f"no file {location} in the repository"
    else:
        path = source
    if not anchor or path.suffix != ".md" or not path.is_file():
        return None
    if unquote(anchor).lower() not in anchors(path, cache):
        return f"no heading for #{anchor} in {path.relative_to(ROOT)}"
    return None


def main() -> None:
    cache: dict[Path, set[str]] = {}
    problems: list[str] = []
    links = with_anchor = 0
    known = repository_paths()
    files = sorted(path for path in known if path.suffix == ".md" and path.is_file())
    for source in files:
        lines = dict(prose_lines(source.read_text(encoding="utf-8")))
        prose = "\n".join(lines.get(number, "") for number in range(1, max(lines, default=0) + 1))
        for number, target in targets(prose):
            if not target or SCHEME.match(target):
                continue
            links += 1
            with_anchor += "#" in target
            problem = broken(source, target, known, cache)
            if problem:
                problems.append(f"{source.relative_to(ROOT)}:{number}: {target}: {problem}")
    if problems:
        print("\n".join(problems))
        raise SystemExit(1)
    print(f"doc links: {links} links, {with_anchor} with an anchor, in {len(files)} files resolve")


if __name__ == "__main__":
    main()
