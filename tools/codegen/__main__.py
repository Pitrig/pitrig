from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path

from .common import ROOT

GENERATORS = sorted(path.parent.name for path in Path(__file__).parent.glob("*/__main__.py"))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    check = ["--check"] if parser.parse_args().check else []
    failed = [
        name
        for name in GENERATORS
        if subprocess.run([sys.executable, "-m", f"tools.codegen.{name}", *check], cwd=ROOT).returncode
    ]
    if failed:
        print(f"generators failed: {', '.join(failed)}", file=sys.stderr)
        raise SystemExit(1)


if __name__ == "__main__":
    main()
