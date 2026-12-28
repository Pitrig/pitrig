import './bootstrap'
import './problem-report/watch-console'
import './ui-language/startup-language'

import { app, BrowserWindow, dialog } from 'electron'
import { join } from 'node:path'

import { createAppServices, disposeAppServices, type AppServices } from './app-services'
import { createAppWindow, isDevelopment } from './app-window'
import { applyDockIcon } from './branding'
import {
  broadcastDeviceState,
  broadcastBoardUpdateProgress,
  broadcastFirstInstallProgress,
  broadcastFontLibraryChanged,
  broadcastImageLibraryChanged,
  broadcastSaveProgress
} from './ipc/broadcast'
import { registerBoards } from './device/boards/register-boards'
import { registerIpcHandlers } from './ipc/register-ipc-handlers'
import { registerDraftKeeper } from './draft-keeper/register-draft-keeper'
import { registerProblemReport } from './problem-report/register-problem-report'
import { QuitGuard } from './quit-guard'
import { registerTelemetryBridge } from './telemetry-bridge/register-telemetry-bridge'
import { registerUiLanguage } from './ui-language/register-ui-language'
import { offerUpdateEverything, registerUpdates } from './updates/register-updates'
import { asksToUpdateEverything } from './updates/update-everything'
import { registerUsage } from './usage/register-usage'

if (isDevelopment() && process.env.PITRIG_REMOTE_DEBUG) {
  app.commandLine.appendSwitch('remote-debugging-port', process.env.PITRIG_REMOTE_DEBUG)
  app.commandLine.appendSwitch('remote-allow-origins', 'http://localhost')
}

const usage = registerUsage()
const services: AppServices = createAppServices({
  onDeviceState: (state) => {
    broadcastDeviceState(state)
    usage.observeDevice(state)
  },
  onBoardUpdateProgress: broadcastBoardUpdateProgress,
  onFirstInstallProgress: broadcastFirstInstallProgress,
  onFontLibraryChanged: broadcastFontLibraryChanged,
  onImageLibraryChanged: broadcastImageLibraryChanged,
  onSaveProgress: (progress) => {
    broadcastSaveProgress(progress)
    usage.observeSave(progress)
  },
  onConversionFailed: (message) => void dialog.showMessageBox({ type: 'warning', message })
})
const quitGuard = new QuitGuard(() => services.deviceService.getState().activity)
registerDraftKeeper()
registerProblemReport(services.deviceService)
registerUiLanguage(() => services.deviceService.whenIdle())
const telemetryBridge = registerTelemetryBridge(services.deviceService)
const boards = registerBoards(services.deviceService, join(app.getPath('userData'), 'boards.json'), () =>
  telemetryBridge.handover.pluginStatus()
)
const updates = registerUpdates(
  services.deviceService,
  services.firmwareUpdateService,
  () => telemetryBridge.getStatus().plugin?.playing === true
)
const CLEANUP_TIMEOUT_MS = 4000
let quitAfterDeviceCleanup = false

function createWindow(): void {
  quitGuard.watch(
    createAppWindow({
      preload: join(__dirname, '../preload/index.cjs'),
      renderer: '../renderer/index.html'
    })
  )
}

app.on('second-instance', (_event, argv) => {
  if (asksToUpdateEverything(argv)) offerUpdateEverything()
  const [window] = BrowserWindow.getAllWindows()
  if (!window) return
  if (window.isMinimized()) window.restore()
  window.focus()
})

app.whenReady().then(() => {
  applyDockIcon()
  registerIpcHandlers(services)
  createWindow()
  boards.start()
  updates.start()
  usage.start(telemetryBridge, () => services.bundledTemplates.starters())

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('before-quit', (event) => {
  if (quitAfterDeviceCleanup) {
    return
  }
  const [window] = BrowserWindow.getAllWindows()
  if (quitGuard.holds(event, window, () => app.quit())) return
  event.preventDefault()
  updates.stop()
  void Promise.race([
    disposeAppServices(services, telemetryBridge),
    new Promise((resolve) => setTimeout(resolve, CLEANUP_TIMEOUT_MS))
  ]).finally(() => {
    quitAfterDeviceCleanup = true
    app.quit()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
