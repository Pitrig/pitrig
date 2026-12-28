import { ipcRenderer, type IpcRendererEvent } from 'electron'

import {
  CONFIG_LIBRARY_DELETE_CHANNEL,
  CONFIG_LIBRARY_LIST_CHANNEL,
  CONFIG_LIBRARY_READ_CHANNEL,
  CONFIG_RECENT_FORGET_CHANNEL,
  CONFIG_RECENT_READ_CHANNEL
} from '../shared/config-library'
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
  type UpdateStatus
} from '../shared/app-updates'
import { boardsApi } from './boards-api'
import { draftKeeperApi } from './draft-keeper-api'
import { problemReportApi } from './problem-report-api'
import { USAGE_GET_CHANNEL, USAGE_SET_CHANNEL } from '../shared/usage'
import {
  UI_LANGUAGE_GET_CHANNEL,
  UI_LANGUAGE_RESTART_CHANNEL,
  UI_LANGUAGE_SET_CHANNEL
} from '../shared/ui-language'
import {
  IMAGE_CANCEL_UPLOAD_CHANNEL,
  IMAGE_CLEAR_CHANNEL,
  IMAGE_SELECT_SOURCE_CHANNEL,
} from '../shared/image-assets'
import {
  IMAGE_LIBRARY_ADD_CHANNEL,
  IMAGE_LIBRARY_CHANGED_CHANNEL,
  IMAGE_LIBRARY_LIST_CHANNEL,
  IMAGE_LIBRARY_REMOVE_CHANNEL,
  type ImageLibrarySnapshot
} from '../shared/image-library'
import { DASHBOARD_FILE_INSPECT_CHANNEL, DASHBOARD_FILE_SAVE_CHANNEL } from '../shared/dashboard-files'
import {
  CONFIGURATION_FILE_LOAD_CHANNEL,
  CONFIGURATION_FILE_SAVE_CHANNEL
} from '../shared/configuration-files'
import {
  TELEMETRY_BRIDGE_INPUT_CHANNEL,
  TELEMETRY_BRIDGE_INTEREST_CHANNEL,
  TELEMETRY_BRIDGE_OWN_CHANNEL,
  TELEMETRY_BRIDGE_SIMULATE_CHANNEL,
  TELEMETRY_BRIDGE_SNAPSHOT_CHANNEL,
  TELEMETRY_BRIDGE_START_CHANNEL,
  TELEMETRY_BRIDGE_STATUS_CHANGED_CHANNEL,
  TELEMETRY_BRIDGE_STATUS_CHANNEL,
  type PluginInput,
  type PluginOwnAnswer,
  type TelemetryBridgeStatus,
  type TelemetrySnapshot
} from '../shared/telemetry-bridge'
import {
  DEVICE_AUTO_CONNECT_CHANNEL,
  DEVICE_CANCEL_AUTO_CONNECT_CHANNEL,
  DEVICE_CONNECT_CHANNEL,
  DEVICE_CONFIGURATION_READ_CHANNEL,
  DEVICE_CONFIGURATION_RESET_CHANNEL,
  DEVICE_CONFIGURATION_APPLY_CHANNEL,
  DEVICE_DISCONNECT_CHANNEL,
  DEVICE_GET_STATE_CHANNEL,
  DEVICE_LIST_PORTS_CHANNEL,
  DEVICE_STATE_CHANGED_CHANNEL,
  DEVICE_REBOOT_CHANNEL,
  type DeviceState
} from '../shared/device'
import { DEVICE_DISPLAY_PANEL_SET_CHANNEL } from '../shared/display-panel'
import { DEVICE_DISPLAY_ROTATION_SET_CHANNEL } from '../shared/display-rotation'
import {
  BOARD_UPDATE_CHANNEL,
  BOARD_UPDATE_PROGRESS_CHANNEL,
  FIRMWARE_CANCEL_UPLOAD_CHANNEL,
  FIRMWARE_SELECT_SOURCE_CHANNEL,
  type BoardUpdateProgress
} from '../shared/firmware-update'
import {
  FIRST_INSTALL_CANCEL_CHANNEL,
  FIRST_INSTALL_PROGRESS_CHANNEL,
  FIRST_INSTALL_START_CHANNEL,
  type FirstInstallProgress
} from '../shared/first-install'
import {
  FONT_CANCEL_UPLOAD_CHANNEL,
  FONT_CLEAR_CHANNEL
} from '../shared/font-assets'
import {
  FONT_CATALOG_LIST_CHANNEL,
  FONT_CATALOG_PREVIEW_CHANNEL,
  FONT_LIBRARY_ADD_CHANNEL,
  FONT_LIBRARY_CHANGED_CHANNEL,
  FONT_LIBRARY_FACES_CHANNEL,
  FONT_LIBRARY_IMPORT_CHANNEL,
  FONT_LIBRARY_LIST_CHANNEL,
  FONT_LIBRARY_REMOVE_CHANNEL,
  type FontLibrarySnapshot
} from '../shared/font-library'
import {
  APP_GET_INFO_CHANNEL,
  type PitrigApi,
  type TelemetryBridgeApi
} from '../shared/ipc'
import {
  SAVE_PROGRESS_CHANNEL,
  SAVE_TO_BOARD_CHANNEL,
  type SaveProgress
} from '../shared/save-to-board'
import { PREVIEW_ASSETS_READ_CHANNEL } from '../shared/preview-assets'
import {
  TEMPLATE_ADOPT_CHANNEL,
  TEMPLATE_DELETE_CHANNEL,
  TEMPLATE_IMPORT_CHANNEL,
  TEMPLATE_LIST_CHANNEL,
  TEMPLATE_OPEN_CREDIT_CHANNEL,
  TEMPLATE_READ_CHANNEL,
  TEMPLATE_SAVE_CHANNEL,
  TEMPLATE_SHARE_CHANNEL
} from '../shared/templates'

const telemetryBridgeApi: TelemetryBridgeApi = {
  getStatus: () => ipcRenderer.invoke(TELEMETRY_BRIDGE_STATUS_CHANNEL),
  start: (request) => ipcRenderer.invoke(TELEMETRY_BRIDGE_START_CHANNEL, request),
  setInterest: (interest) => ipcRenderer.invoke(TELEMETRY_BRIDGE_INTEREST_CHANNEL, interest),
  simulate: (simulation) => ipcRenderer.invoke(TELEMETRY_BRIDGE_SIMULATE_CHANNEL, simulation),
  onStatus: (listener) => {
    const handler = (_event: IpcRendererEvent, status: TelemetryBridgeStatus): void =>
      listener(status)
    ipcRenderer.on(TELEMETRY_BRIDGE_STATUS_CHANGED_CHANNEL, handler)
    return () => ipcRenderer.removeListener(TELEMETRY_BRIDGE_STATUS_CHANGED_CHANNEL, handler)
  },
  onSnapshot: (listener) => {
    const handler = (_event: IpcRendererEvent, snapshot: TelemetrySnapshot): void =>
      listener(snapshot)
    ipcRenderer.on(TELEMETRY_BRIDGE_SNAPSHOT_CHANNEL, handler)
    return () => ipcRenderer.removeListener(TELEMETRY_BRIDGE_SNAPSHOT_CHANNEL, handler)
  },
  onInput: (listener) => {
    const handler = (_event: IpcRendererEvent, input: PluginInput): void => listener(input)
    ipcRenderer.on(TELEMETRY_BRIDGE_INPUT_CHANNEL, handler)
    return () => ipcRenderer.removeListener(TELEMETRY_BRIDGE_INPUT_CHANNEL, handler)
  },
  onOwnAnswer: (listener) => {
    const handler = (_event: IpcRendererEvent, answer: PluginOwnAnswer): void => listener(answer)
    ipcRenderer.on(TELEMETRY_BRIDGE_OWN_CHANNEL, handler)
    return () => ipcRenderer.removeListener(TELEMETRY_BRIDGE_OWN_CHANNEL, handler)
  }
}

export const productApi: PitrigApi = {
  getAppInfo: () => ipcRenderer.invoke(APP_GET_INFO_CHANNEL),
  loadConfigurationFile: () => ipcRenderer.invoke(CONFIGURATION_FILE_LOAD_CHANNEL),
  saveConfigurationFile: (request) =>
    ipcRenderer.invoke(CONFIGURATION_FILE_SAVE_CHANNEL, request),
  listConfigurations: () => ipcRenderer.invoke(CONFIG_LIBRARY_LIST_CHANNEL),
  readSavedConfiguration: (request) => ipcRenderer.invoke(CONFIG_LIBRARY_READ_CHANNEL, request),
  deleteSavedConfiguration: (request) => ipcRenderer.invoke(CONFIG_LIBRARY_DELETE_CHANNEL, request),
  readRecentConfiguration: (request) => ipcRenderer.invoke(CONFIG_RECENT_READ_CHANNEL, request),
  forgetRecentConfiguration: (request) =>
    ipcRenderer.invoke(CONFIG_RECENT_FORGET_CHANNEL, request),
  listTemplates: () => ipcRenderer.invoke(TEMPLATE_LIST_CHANNEL),
  readTemplate: (request) => ipcRenderer.invoke(TEMPLATE_READ_CHANNEL, request),
  adoptTemplate: (request) => ipcRenderer.invoke(TEMPLATE_ADOPT_CHANNEL, request),
  openTemplateCredit: (request) => ipcRenderer.invoke(TEMPLATE_OPEN_CREDIT_CHANNEL, request),
  saveTemplate: (request) => ipcRenderer.invoke(TEMPLATE_SAVE_CHANNEL, request),
  deleteTemplate: (request) => ipcRenderer.invoke(TEMPLATE_DELETE_CHANNEL, request),
  shareTemplate: (request) => ipcRenderer.invoke(TEMPLATE_SHARE_CHANNEL, request),
  importTemplateFile: (request) => ipcRenderer.invoke(TEMPLATE_IMPORT_CHANNEL, request),
  listSerialPorts: () => ipcRenderer.invoke(DEVICE_LIST_PORTS_CHANNEL),
  getDeviceState: () => ipcRenderer.invoke(DEVICE_GET_STATE_CHANNEL),
  connectDevice: (request) => ipcRenderer.invoke(DEVICE_CONNECT_CHANNEL, request),
  autoConnectDevice: () => ipcRenderer.invoke(DEVICE_AUTO_CONNECT_CHANNEL),
  cancelAutoConnect: () => ipcRenderer.invoke(DEVICE_CANCEL_AUTO_CONNECT_CHANNEL),
  disconnectDevice: () => ipcRenderer.invoke(DEVICE_DISCONNECT_CHANNEL),
  readDeviceConfiguration: () => ipcRenderer.invoke(DEVICE_CONFIGURATION_READ_CHANNEL),
  applyDeviceConfiguration: (request) =>
    ipcRenderer.invoke(DEVICE_CONFIGURATION_APPLY_CHANNEL, request),
  saveToBoard: (request) => ipcRenderer.invoke(SAVE_TO_BOARD_CHANNEL, request),
  resetDeviceConfiguration: () => ipcRenderer.invoke(DEVICE_CONFIGURATION_RESET_CHANNEL),
  rebootDevice: () => ipcRenderer.invoke(DEVICE_REBOOT_CHANNEL),
  setDisplayPanel: (request) => ipcRenderer.invoke(DEVICE_DISPLAY_PANEL_SET_CHANNEL, request),
  setDisplayRotation: (request) => ipcRenderer.invoke(DEVICE_DISPLAY_ROTATION_SET_CHANNEL, request),
  listFontLibrary: () => ipcRenderer.invoke(FONT_LIBRARY_LIST_CHANNEL),
  readFontFaces: (request) => ipcRenderer.invoke(FONT_LIBRARY_FACES_CHANNEL, request),
  importFontFace: (request) => ipcRenderer.invoke(FONT_LIBRARY_IMPORT_CHANNEL, request),
  removeFontFace: (request) => ipcRenderer.invoke(FONT_LIBRARY_REMOVE_CHANNEL, request),
  listFontCatalog: () => ipcRenderer.invoke(FONT_CATALOG_LIST_CHANNEL),
  previewFontCatalogFace: (request) => ipcRenderer.invoke(FONT_CATALOG_PREVIEW_CHANNEL, request),
  addFontFromCatalog: (request) => ipcRenderer.invoke(FONT_LIBRARY_ADD_CHANNEL, request),
  cancelFontUpload: () => ipcRenderer.invoke(FONT_CANCEL_UPLOAD_CHANNEL),
  clearFontAssets: () => ipcRenderer.invoke(FONT_CLEAR_CHANNEL),
  selectFirmwareSource: () => ipcRenderer.invoke(FIRMWARE_SELECT_SOURCE_CHANNEL),
  cancelFirmwareUpload: () => ipcRenderer.invoke(FIRMWARE_CANCEL_UPLOAD_CHANNEL),
  updateBoard: (request) => ipcRenderer.invoke(BOARD_UPDATE_CHANNEL, request),
  installPitrig: (request) => ipcRenderer.invoke(FIRST_INSTALL_START_CHANNEL, request),
  cancelPitrigInstall: () => ipcRenderer.invoke(FIRST_INSTALL_CANCEL_CHANNEL),
  getUpdateStatus: () => ipcRenderer.invoke(UPDATES_GET_STATUS_CHANNEL),
  checkForUpdates: () => ipcRenderer.invoke(UPDATES_CHECK_CHANNEL),
  installAppUpdate: (request) => ipcRenderer.invoke(UPDATES_INSTALL_APP_CHANNEL, request),
  takeUpdateEverything: () => ipcRenderer.invoke(UPDATES_TAKE_EVERYTHING_CHANNEL),
  onUpdateEverything: (listener) => {
    const handler = (): void => listener()
    ipcRenderer.on(UPDATES_EVERYTHING_REQUESTED_CHANNEL, handler)
    return () => ipcRenderer.removeListener(UPDATES_EVERYTHING_REQUESTED_CHANNEL, handler)
  },
  openUpdatePage: (request) => ipcRenderer.invoke(UPDATES_OPEN_PAGE_CHANNEL, request),
  prepareReleaseFirmware: () => ipcRenderer.invoke(UPDATES_PREPARE_FIRMWARE_CHANNEL),
  installSimHubPlugin: (request) => ipcRenderer.invoke(UPDATES_INSTALL_PLUGIN_CHANNEL, request),
  onUpdateStatus: (listener) => {
    const handler = (_event: IpcRendererEvent, status: UpdateStatus): void => listener(status)
    ipcRenderer.on(UPDATES_STATUS_CHANNEL, handler)
    return () => ipcRenderer.removeListener(UPDATES_STATUS_CHANNEL, handler)
  },
  getUsageSettings: () => ipcRenderer.invoke(USAGE_GET_CHANNEL),
  setUsageSettings: (request) => ipcRenderer.invoke(USAGE_SET_CHANNEL, request),
  getUiLanguage: () => ipcRenderer.invoke(UI_LANGUAGE_GET_CHANNEL),
  setUiLanguage: (request) => ipcRenderer.invoke(UI_LANGUAGE_SET_CHANNEL, request),
  restartForUiLanguage: () => ipcRenderer.invoke(UI_LANGUAGE_RESTART_CHANNEL),
  selectImageSource: () => ipcRenderer.invoke(IMAGE_SELECT_SOURCE_CHANNEL),
  cancelImageUpload: () => ipcRenderer.invoke(IMAGE_CANCEL_UPLOAD_CHANNEL),
  clearImageAssets: () => ipcRenderer.invoke(IMAGE_CLEAR_CHANNEL),
  readPreviewAssets: () => ipcRenderer.invoke(PREVIEW_ASSETS_READ_CHANNEL),
  listImageLibrary: () => ipcRenderer.invoke(IMAGE_LIBRARY_LIST_CHANNEL),
  addImagesToLibrary: (request) => ipcRenderer.invoke(IMAGE_LIBRARY_ADD_CHANNEL, request),
  removeLibraryImage: (request) => ipcRenderer.invoke(IMAGE_LIBRARY_REMOVE_CHANNEL, request),
  onImageLibraryChanged: (listener) => {
    const handler = (_event: IpcRendererEvent, snapshot: ImageLibrarySnapshot): void =>
      listener(snapshot)
    ipcRenderer.on(IMAGE_LIBRARY_CHANGED_CHANNEL, handler)
    return () => ipcRenderer.removeListener(IMAGE_LIBRARY_CHANGED_CHANNEL, handler)
  },
  inspectDashboardShare: (request) => ipcRenderer.invoke(DASHBOARD_FILE_INSPECT_CHANNEL, request),
  saveDashboardShare: (request) => ipcRenderer.invoke(DASHBOARD_FILE_SAVE_CHANNEL, request),
  onBoardUpdateProgress: (listener) => {
    const handler = (_event: IpcRendererEvent, progress: BoardUpdateProgress): void =>
      listener(progress)
    ipcRenderer.on(BOARD_UPDATE_PROGRESS_CHANNEL, handler)
    return () => ipcRenderer.removeListener(BOARD_UPDATE_PROGRESS_CHANNEL, handler)
  },
  onPitrigInstallProgress: (listener) => {
    const handler = (_event: IpcRendererEvent, progress: FirstInstallProgress): void =>
      listener(progress)
    ipcRenderer.on(FIRST_INSTALL_PROGRESS_CHANNEL, handler)
    return () => ipcRenderer.removeListener(FIRST_INSTALL_PROGRESS_CHANNEL, handler)
  },
  onSaveProgress: (listener) => {
    const handler = (_event: IpcRendererEvent, progress: SaveProgress): void => listener(progress)
    ipcRenderer.on(SAVE_PROGRESS_CHANNEL, handler)
    return () => ipcRenderer.removeListener(SAVE_PROGRESS_CHANNEL, handler)
  },
  onFontLibraryChanged: (listener) => {
    const handler = (_event: IpcRendererEvent, snapshot: FontLibrarySnapshot): void =>
      listener(snapshot)
    ipcRenderer.on(FONT_LIBRARY_CHANGED_CHANNEL, handler)
    return () => ipcRenderer.removeListener(FONT_LIBRARY_CHANGED_CHANNEL, handler)
  },
  onDeviceStateChanged: (listener) => {
    const handler = (_event: IpcRendererEvent, state: DeviceState): void => listener(state)
    ipcRenderer.on(DEVICE_STATE_CHANGED_CHANNEL, handler)
    return () => ipcRenderer.removeListener(DEVICE_STATE_CHANGED_CHANNEL, handler)
  },
  boards: boardsApi,
  telemetryBridge: telemetryBridgeApi,
  draftKeeper: draftKeeperApi,
  problemReport: problemReportApi
}
