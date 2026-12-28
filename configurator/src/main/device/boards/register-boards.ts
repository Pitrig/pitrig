import { ipcMain } from 'electron'

import {
  BOARD_NAME_LIMIT,
  BOARDS_CHANGED_CHANNEL,
  BOARDS_GET_CHANNEL,
  BOARDS_RENAME_CHANNEL,
  BOARDS_SELECT_CHANNEL,
  BOARDS_WORK_CHANNEL,
  isBoardKey,
  isPortKey,
  type BoardRenameRequest,
  type BoardSelectRequest,
  type BoardWorkReport
} from '../../../shared/boards'
import type { PluginStatus } from '../../../shared/telemetry-bridge'
import { broadcastToWindows } from '../../ipc/broadcast'
import { t } from '@shared/ui-text'
import { failure } from '../device-errors'
import type { DeviceService } from '../device-service'
import type { BoardDesk } from './board-desk'
import { KnownBoardsFile, pitrigBoardOf } from './known-boards'

export function registerBoards(
  deviceService: DeviceService,
  path: string,
  plugin: () => PluginStatus | undefined
): BoardDesk {
  const desk = deviceService.openBoards({
    file: new KnownBoardsFile(path),
    plugin,
    onChanged: (snapshot) => broadcastToWindows(BOARDS_CHANGED_CHANNEL, snapshot)
  })
  ipcMain.handle(BOARDS_GET_CHANNEL, () => desk.snapshot())
  ipcMain.handle(BOARDS_SELECT_CHANNEL, (_event, request: unknown) =>
    isSelectRequest(request)
      ? desk.select(request.key)
      : failure({ code: 'invalid_request', message: t('protocol.bridgeService.invalidRequest') })
  )
  ipcMain.handle(BOARDS_RENAME_CHANNEL, (_event, request: unknown) => {
    if (isRenameRequest(request)) desk.rename(request.key, request.name)
  })
  ipcMain.handle(BOARDS_WORK_CHANNEL, (_event, report: unknown) => {
    if (isWorkReport(report)) desk.reportWork(report)
  })
  return desk
}

function isSelectRequest(value: unknown): value is BoardSelectRequest {
  if (typeof value !== 'object' || value === null) return false
  const { key } = value as Partial<BoardSelectRequest>
  return key === undefined || isBoardKey(key) || isPortKey(key)
}

function isRenameRequest(value: unknown): value is BoardRenameRequest {
  if (typeof value !== 'object' || value === null) return false
  const { key, name } = value as Partial<BoardRenameRequest>
  return isBoardKey(key) && typeof name === 'string' && name.length <= BOARD_NAME_LIMIT
}

function isWorkReport(value: unknown): value is BoardWorkReport {
  if (typeof value !== 'object' || value === null) return false
  const { offline } = value as Partial<BoardWorkReport>
  return offline === undefined || pitrigBoardOf(offline) !== undefined
}
