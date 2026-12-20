from __future__ import annotations

import re
import subprocess
from collections.abc import Iterator
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RELEASE_HEADING = re.compile(r"^## (\S+) — \S+ — firmware \S+$", re.MULTILINE)


def tag_exists(tag: str) -> bool:
    result = subprocess.run(
        ["git", "rev-parse", "--quiet", "--verify", f"refs/tags/{tag}"],
        cwd=ROOT,
        capture_output=True,
        text=True,
    )
    return result.returncode == 0


def release_tags() -> Iterator[str]:
    changelog = (ROOT / "CHANGELOG.md").read_text(encoding="utf-8")
    for heading in RELEASE_HEADING.finditer(changelog):
        tag = f"v{heading.group(1)}"
        if tag_exists(tag):
            yield tag


def previous_release_tag() -> str | None:
    return next(release_tags(), None)

