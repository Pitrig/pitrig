import { ipcMain } from 'electron'

import {
  DRAFT_KEEPER_CLEAR_CHANNEL,
  DRAFT_KEEPER_KEEP_CHANNEL,
  DRAFT_KEEPER_KEEP_NOW_CHANNEL,
  DRAFT_KEEPER_READ_CHANNEL,
  DRAFT_KEEPER_SURVIVED_CHANNEL,
  DRAFT_KEEPER_UNREADABLE_CHANNEL,
  isKeptDraftRequest
} from '../../shared/draft-keeper'
import { clearKeptDraft, forgetTries, keepDraft, markUnreadable, readKeptDraft } from './draft-keeper'

export function registerDraftKeeper(): void {
  ipcMain.handle(DRAFT_KEEPER_KEEP_CHANNEL, (_event, request: unknown) =>
    isKeptDraftRequest(request) && keepDraft(request)
  )
  ipcMain.on(DRAFT_KEEPER_KEEP_NOW_CHANNEL, (event, request: unknown) => {
    event.returnValue = isKeptDraftRequest(request) && keepDraft(request)
  })
  ipcMain.handle(DRAFT_KEEPER_READ_CHANNEL, () => readKeptDraft())
  ipcMain.handle(DRAFT_KEEPER_CLEAR_CHANNEL, () => clearKeptDraft())
  ipcMain.handle(DRAFT_KEEPER_UNREADABLE_CHANNEL, () => markUnreadable())
  ipcMain.on(DRAFT_KEEPER_SURVIVED_CHANNEL, () => forgetTries())
}
