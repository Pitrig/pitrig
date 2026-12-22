#!/usr/bin/env python3
from __future__ import annotations

import subprocess
from pathlib import Path

CONFIGURATOR = Path(__file__).resolve().parent.parent / "configurator"
READ_BOARD_CHANGES = """
import { runnerImport } from 'vite'
try {
  const { module } = await runnerImport('./electron.vite.changelog.ts', { configFile: false, logLevel: 'error' })
  module.readFirmwareChanges()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
"""


def board_changes_problem() -> str | None:
    if not (CONFIGURATOR / "node_modules").is_dir():
        return "cannot read CHANGELOG.md as the configurator's build does: run pnpm install in configurator first"
    try:
        result = subprocess.run(
            ["node", "--input-type=module", "--eval", READ_BOARD_CHANGES],
            cwd=CONFIGURATOR,
            capture_output=True,
            text=True,
        )
    except FileNotFoundError:
        return "cannot read CHANGELOG.md as the configurator's build does: node is not installed"
    if result.returncode == 0:
        return None
    return result.stderr.strip() or "the configurator's build cannot read CHANGELOG.md"


def main() -> None:
    problem = board_changes_problem()
    if problem:
        print(problem)
        raise SystemExit(1)
    print("changelog: the configurator's build reads its board changes")


if __name__ == "__main__":
    main()
