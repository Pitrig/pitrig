import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'

import { writeFileAtomic } from '../write-file-atomic'

const MAXIMUM_ENTRIES = 100

export class ToldRefusals {
  constructor(private readonly path: string) {}

  async untold<Refused extends { text: string }>(refused: readonly Refused[]): Promise<Refused[]> {
    const told = await this.read()
    return refused.filter(({ text }) => !told.includes(digest(text)))
  }

  async record(texts: readonly string[]): Promise<void> {
    if (texts.length === 0) return
    const added = texts.map(digest)
    const kept = (await this.read()).filter((entry) => !added.includes(entry))
    const entries = [...added, ...kept].slice(0, MAXIMUM_ENTRIES)
    await writeFileAtomic(this.path, `${JSON.stringify(entries, null, 2)}\n`).catch(() => undefined)
  }

  private async read(): Promise<string[]> {
    try {
      const parsed: unknown = JSON.parse(await readFile(this.path, 'utf8'))
      if (!Array.isArray(parsed)) return []
      return parsed.filter((entry) => typeof entry === 'string')
    } catch {
      return []
    }
  }
}

function digest(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}
