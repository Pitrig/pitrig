import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { dirname } from 'node:path'

import {
  DRAFT_RECOVERY_VERSION,
  isOptionalText,
  type KeptDraft,
  type KeptDraftRequest,
  type ReadDraft,
  type UnreadableDraft
} from '../../shared/draft-keeper'

export class KeptDraftFile {
  private refusedDraftStays = false

  constructor(private readonly path: string) {}

  keep(request: KeptDraftRequest): boolean {
    const temporary = `${this.path}.${process.pid}.tmp`
    const { configuration, fileName, settings, seen } = request
    const kept: KeptDraft = {
      version: DRAFT_RECOVERY_VERSION,
      savedAt: new Date().toISOString(),
      ...(fileName === undefined ? {} : { fileName }),
      configuration,
      ...(settings === undefined ? {} : { settings }),
      ...(seen === undefined ? {} : { seen })
    }
    try {
      mkdirSync(dirname(this.path), { recursive: true })
      writeFileSync(temporary, JSON.stringify(kept))
      renameSync(temporary, this.path)
      if (this.refusedDraftStays) this.forgetTries()
      this.refusedDraftStays = false
      return true
    } catch (error) {
      rmSync(temporary, { force: true })
      console.error('[draft-keeper] could not keep the draft', error)
      return false
    }
  }

  read(): ReadDraft | UnreadableDraft | undefined {
    if (!existsSync(this.path)) return undefined
    try {
      const draft = parseKept(readFileSync(this.path, 'utf8'))
      if (draft) return { kind: 'draft', draft, tries: this.tries() }
    } catch (error) {
      console.error('[draft-keeper] the kept draft is not readable', error)
    }
    return this.markUnreadable()
  }

  countTry(): void {
    try {
      writeFileSync(this.beside('.tries'), String(this.tries() + 1))
    } catch (error) {
      console.error('[draft-keeper] could not count the try', error)
    }
  }

  markUnreadable(): UnreadableDraft {
    const moved = this.setAside()
    if (moved) this.forgetTries()
    else this.refusedDraftStays = true
    return { kind: 'unreadable', setAside: moved, path: moved ? this.asidePath : this.path }
  }

  survived(): void {
    if (!this.refusedDraftStays) this.forgetTries()
  }

  clear(): void {
    this.forgetTries()
    rmSync(this.path, { force: true })
    this.refusedDraftStays = false
  }

  private beside(ending: string): string {
    return this.path.replace(/\.json$/, ending)
  }

  private tries(): number {
    try {
      const path = this.beside('.tries')
      return existsSync(path) ? Number(readFileSync(path, 'utf8')) || 0 : 0
    } catch {
      return 0
    }
  }

  private forgetTries(): void {
    try {
      rmSync(this.beside('.tries'), { force: true })
    } catch (error) {
      console.error('[draft-keeper] could not forget the tries', error)
    }
  }

  private get asidePath(): string {
    return this.beside('.unreadable.json')
  }

  private setAside(): boolean {
    try {
      renameSync(this.path, this.asidePath)
      return true
    } catch (error) {
      console.error('[draft-keeper] could not rename the kept draft aside', error)
    }
    try {
      copyFileSync(this.path, this.asidePath)
      rmSync(this.path)
      return true
    } catch (error) {
      console.error('[draft-keeper] could not set the kept draft aside', error)
      return false
    }
  }
}

function parseKept(text: string): KeptDraft | undefined {
  const parsed: unknown = JSON.parse(text)
  if (typeof parsed !== 'object' || parsed === null) return undefined
  const { version, savedAt, fileName, configuration, settings, seen } = parsed as Partial<KeptDraft>
  const sound =
    version === DRAFT_RECOVERY_VERSION &&
    typeof savedAt === 'string' &&
    !Number.isNaN(Date.parse(savedAt)) &&
    isOptionalText(fileName) &&
    isOptionalText(seen) &&
    typeof configuration === 'object' &&
    configuration !== null
  return sound ? { version, savedAt, fileName, configuration, settings, seen } : undefined
}
