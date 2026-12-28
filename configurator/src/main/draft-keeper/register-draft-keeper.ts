import { app, ipcMain } from 'electron'

import {
  DRAFT_KEEPER_CLEAR_CHANNEL,
  DRAFT_KEEPER_KEEP_CHANNEL,
  DRAFT_KEEPER_KEEP_NOW_CHANNEL,
  DRAFT_KEEPER_OPENING_CHANNEL,
  DRAFT_KEEPER_READ_CHANNEL,
  DRAFT_KEEPER_SURVIVED_CHANNEL,
  DRAFT_KEEPER_UNREADABLE_CHANNEL,
  isDraftOwner,
  isKeptDraftRequest
} from '../../shared/draft-keeper'
import { DraftKeeper } from './draft-keeper'

export function registerDraftKeeper(): void {
  const keeper = new DraftKeeper(app.getPath('userData'))
  const keep = (request: unknown): boolean =>
    isKeptDraftRequest(request) && keeper.of(request.board).keep(request)
  ipcMain.handle(DRAFT_KEEPER_KEEP_CHANNEL, (_event, request: unknown) => keep(request))
  ipcMain.on(DRAFT_KEEPER_KEEP_NOW_CHANNEL, (event, request: unknown) => {
    event.returnValue = keep(request)
  })
  ipcMain.handle(DRAFT_KEEPER_READ_CHANNEL, () => keeper.read())
  ipcMain.on(DRAFT_KEEPER_OPENING_CHANNEL, (event, board: unknown) => {
    if (isDraftOwner(board)) keeper.of(board).countTry()
    event.returnValue = true
  })
  ipcMain.handle(DRAFT_KEEPER_CLEAR_CHANNEL, (_event, board: unknown) => {
    if (isDraftOwner(board)) keeper.of(board).clear()
  })
  ipcMain.handle(DRAFT_KEEPER_UNREADABLE_CHANNEL, (_event, board: unknown) =>
    isDraftOwner(board) ? keeper.of(board).markUnreadable() : undefined
  )
  ipcMain.on(DRAFT_KEEPER_SURVIVED_CHANNEL, (_event, board: unknown) => {
    if (isDraftOwner(board)) keeper.of(board).survived()
  })
}
