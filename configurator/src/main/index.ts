import { app, BrowserWindow, crashReporter } from 'electron'
import { join } from 'node:path'

import { STARTUP_UI_LANGUAGE } from './ui-language/startup-language'

applyBranding()
applyApplicationMenu()
crashReporter.start({ uploadToServer: false })

if (!app.requestSingleInstanceLock()) {
  app.exit(0)
}

import { applyApplicationMenu } from './app-menu'
import { createAppServices, disposeAppServices, type AppServices } from './app-services'
import { createAppWindow, isDevelopment } from './app-window'
import { applyBranding, applyDockIcon } from './branding'
import {
  broadcastDeviceState,
  broadcastBoardUpdateProgress,
  broadcastFirstInstallProgress,
  broadcastFontLibraryChanged,
  broadcastImageLibraryChanged,
  broadcastSaveProgress
} from './ipc/broadcast'
import { registerIpcHandlers } from './ipc/register-ipc-handlers'
import { registerDraftKeeper } from './draft-keeper/register-draft-keeper'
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
  }
})
registerDraftKeeper()
registerUiLanguage(() => services.deviceService.whenIdle())
const telemetryBridge = registerTelemetryBridge(services.deviceService)
const updates = registerUpdates(services.deviceService, services.firmwareUpdateService)
const CLEANUP_TIMEOUT_MS = 4000
let quitAfterDeviceCleanup = false

function createWindow(): void {
  createAppWindow({
    preload: join(__dirname, '../preload/index.cjs'),
    renderer: '../renderer/index.html',
    uiLanguage: STARTUP_UI_LANGUAGE
  })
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
