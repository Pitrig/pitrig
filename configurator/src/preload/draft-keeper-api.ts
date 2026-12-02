import { ipcRenderer } from 'electron'

import {
  DRAFT_KEEPER_CLEAR_CHANNEL,
  DRAFT_KEEPER_KEEP_CHANNEL,
  DRAFT_KEEPER_KEEP_NOW_CHANNEL,
  DRAFT_KEEPER_READ_CHANNEL,
  DRAFT_KEEPER_SURVIVED_CHANNEL,
  DRAFT_KEEPER_UNREADABLE_CHANNEL,
  type DraftKeeperApi
} from '../shared/draft-keeper'

export const draftKeeperApi: DraftKeeperApi = {
  keep: (request) => ipcRenderer.invoke(DRAFT_KEEPER_KEEP_CHANNEL, request),
  keepNow: (request) => ipcRenderer.sendSync(DRAFT_KEEPER_KEEP_NOW_CHANNEL, request) === true,
  read: () => ipcRenderer.invoke(DRAFT_KEEPER_READ_CHANNEL),
  clear: () => ipcRenderer.invoke(DRAFT_KEEPER_CLEAR_CHANNEL),
  markUnreadable: () => ipcRenderer.invoke(DRAFT_KEEPER_UNREADABLE_CHANNEL),
  survived: () => ipcRenderer.send(DRAFT_KEEPER_SURVIVED_CHANNEL)
}
