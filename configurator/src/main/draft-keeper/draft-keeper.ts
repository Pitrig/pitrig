import { readdirSync } from 'node:fs'
import { join } from 'node:path'

import { isBoardKey } from '../../shared/boards'
import {
  BOARD_DRAFTS_FOLDER,
  DRAFT_RECOVERY_FILE,
  type DraftOwner,
  type KeptWork
} from '../../shared/draft-keeper'
import { KeptDraftFile } from './kept-draft-file'

export class DraftKeeper {
  private readonly files = new Map<DraftOwner, KeptDraftFile>()

  constructor(private readonly folder: string) {}

  of(board: DraftOwner): KeptDraftFile {
    const held = this.files.get(board)
    if (held) return held
    const path =
      board === undefined
        ? join(this.folder, DRAFT_RECOVERY_FILE)
        : join(this.folder, BOARD_DRAFTS_FOLDER, `${board}.json`)
    const file = new KeptDraftFile(path)
    this.files.set(board, file)
    return file
  }

  read(): KeptWork[] {
    return [undefined, ...this.boards()].flatMap((board) => {
      const read = this.of(board).read()
      return read ? [{ ...(board === undefined ? {} : { board }), read }] : []
    })
  }

  private boards(): string[] {
    try {
      return readdirSync(join(this.folder, BOARD_DRAFTS_FOLDER))
        .map((name) => name.replace(/\.json$/, ''))
        .filter(isBoardKey)
    } catch {
      return []
    }
  }
}
