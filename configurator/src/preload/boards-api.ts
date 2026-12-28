import { ipcRenderer, type IpcRendererEvent } from 'electron'

import {
  BOARDS_CHANGED_CHANNEL,
  BOARDS_GET_CHANNEL,
  BOARDS_RENAME_CHANNEL,
  BOARDS_SELECT_CHANNEL,
  BOARDS_WORK_CHANNEL,
  type BoardsApi,
  type BoardsSnapshot
} from '../shared/boards'

export const boardsApi: BoardsApi = {
  get: () => ipcRenderer.invoke(BOARDS_GET_CHANNEL),
  select: (request) => ipcRenderer.invoke(BOARDS_SELECT_CHANNEL, request),
  rename: (request) => ipcRenderer.invoke(BOARDS_RENAME_CHANNEL, request),
  reportWork: (report) => ipcRenderer.invoke(BOARDS_WORK_CHANNEL, report),
  onChanged: (listener) => {
    const handler = (_event: IpcRendererEvent, snapshot: BoardsSnapshot): void => listener(snapshot)
    ipcRenderer.on(BOARDS_CHANGED_CHANNEL, handler)
    return () => ipcRenderer.removeListener(BOARDS_CHANGED_CHANNEL, handler)
  }
}
