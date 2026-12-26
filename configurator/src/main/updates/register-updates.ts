import { ipcMain } from 'electron'

import {
  UPDATES_CHECK_CHANNEL,
  UPDATES_GET_STATUS_CHANNEL,
  UPDATES_INSTALL_APP_CHANNEL,
  UPDATES_INSTALL_PLUGIN_CHANNEL,
  UPDATES_OPEN_PAGE_CHANNEL,
  UPDATES_PREPARE_FIRMWARE_CHANNEL,
  UPDATES_EVERYTHING_REQUESTED_CHANNEL,
  UPDATES_STATUS_CHANNEL,
  UPDATES_TAKE_EVERYTHING_CHANNEL,
  type InstallAppRequest,
  type InstallPluginRequest,
  type InstallPluginResult,
  type OpenUpdatePageRequest
} from '../../shared/app-updates'
import type { DeviceService } from '../device/device-service'
import type { FirmwareUpdateService } from '../firmware-update/firmware-update-service'
import { broadcastToWindows } from '../ipc/broadcast'
import { FirmwareOffer } from './firmware-offer'
import { requestUpdateEverything, takeUpdateEverything } from './update-everything'
import { UpdateService } from './update-service'
import { t } from '@shared/ui-text'

export function registerUpdates(
  deviceService: DeviceService,
  firmwareUpdateService: FirmwareUpdateService,
  gameRuns: () => boolean
): UpdateService {
  const service = new UpdateService(
    deviceService,
    firmwareUpdateService,
    new FirmwareOffer(deviceService, gameRuns),
    (status) => broadcastToWindows(UPDATES_STATUS_CHANNEL, status)
  )
  ipcMain.handle(UPDATES_GET_STATUS_CHANNEL, () => service.status())
  ipcMain.handle(UPDATES_CHECK_CHANNEL, () => service.check())
  ipcMain.handle(UPDATES_INSTALL_APP_CHANNEL, (_event, request: unknown) =>
    service.installApp((request as Partial<InstallAppRequest> | null)?.resume === true)
  )
  ipcMain.handle(UPDATES_TAKE_EVERYTHING_CHANNEL, () => takeUpdateEverything())
  ipcMain.handle(UPDATES_OPEN_PAGE_CHANNEL, async (_event, request: unknown) => {
    if (isOpenPageRequest(request)) await service.openPage(request.page)
  })
  ipcMain.handle(UPDATES_PREPARE_FIRMWARE_CHANNEL, () => service.prepareFirmware())
  ipcMain.handle(UPDATES_INSTALL_PLUGIN_CHANNEL, (_event, request: unknown) => {
    if (isInstallPluginRequest(request)) return service.installPlugin(request.closeSimHub)
    const result: InstallPluginResult = {
      outcome: 'failed',
      message: t('updates.simhub.invalidRequest')
    }
    return result
  })
  return service
}

export function offerUpdateEverything(): void {
  requestUpdateEverything()
  broadcastToWindows(UPDATES_EVERYTHING_REQUESTED_CHANNEL, undefined)
}

function isOpenPageRequest(value: unknown): value is OpenUpdatePageRequest {
  const page = (value as Partial<OpenUpdatePageRequest> | null)?.page
  return (
    page === 'release' ||
    page === 'simhub' ||
    page === 'contact' ||
    page === 'discord' ||
    page === 'issues' ||
    page === 'privacy'
  )
}

function isInstallPluginRequest(value: unknown): value is InstallPluginRequest {
  return typeof (value as Partial<InstallPluginRequest> | null)?.closeSimHub === 'boolean'
}
