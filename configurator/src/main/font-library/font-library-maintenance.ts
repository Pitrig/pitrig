import { stat } from 'node:fs/promises'
import { join } from 'node:path'

import { hasTabularDigits } from './font-metrics'
import { readFaceFile, type StoredEntry, type StoredIndex } from './font-library-files'

export async function dropMissingFaces(
  index: StoredIndex,
  facesDirectory: string
): Promise<number> {
  const kept: StoredEntry[] = []
  let missing = 0
  for (const entry of index.entries) {
    try {
      await stat(join(facesDirectory, entry.file))
      kept.push(entry)
    } catch {
      missing += 1
    }
  }
  index.entries = kept
  return missing
}

export async function backfillTabularDigits(
  index: StoredIndex,
  facesDirectory: string
): Promise<boolean> {
  let changed = false
  for (const entry of index.entries) {
    if (entry.tabularDigits !== undefined) continue
    const bytes = await readFaceFile(join(facesDirectory, entry.file))
    const tabular = bytes ? hasTabularDigits(bytes) : undefined
    if (tabular === undefined) continue
    entry.tabularDigits = tabular
    changed = true
  }
  return changed
}
