import type { AssetResult } from './asset-upload'
import type { BoardsApi } from './boards'
import type { DraftKeeperApi } from './draft-keeper'
import type { ProblemReportApi } from './problem-report'
import type { UsageSetRequest, UsageSettings } from './usage'
import type { UiLanguageSetRequest, UiLanguageSettings } from './ui-language'
import type { ImageSourceSelection } from './image-assets'
import type {
  ImageLibraryAddRequest,
  ImageLibraryEntry,
  ImageLibraryIdRequest,
  ImageLibrarySnapshot
} from './image-library'
import type {
  DashboardFileResult,
  DashboardShareInspectRequest,
  DashboardShareRequest,
  DashboardShareSaveValue,
  DashboardShareSummary,
  OpenedDashboard
} from './dashboard-files'
import type {
  ConnectDeviceRequest,
  DeviceConfigurationApplyResult,
  DeviceConfigurationRequest,
  DeviceConfigurationResetResult,
  DeviceResult,
  DeviceState,
  SerialPortSummary
} from './device'
import type { DeviceDisplayPanelRequest } from './display-panel'
import type { DeviceDisplayRotationRequest } from './display-rotation'
import type {
  InstallPluginRequest,
  InstallPluginResult,
  InstallAppRequest,
  OpenUpdatePageRequest,
  PrepareFirmwareResult,
  UpdateEverythingStart,
  UpdateStatus
} from './app-updates'
import type {
  BoardUpdateProgress,
  BoardUpdateRequest,
  BoardUpdateResult,
  FirmwareSourceSelection,
  FirmwareUpdateResult
} from './firmware-update'
import type {
  FirstInstallProgress,
  FirstInstallRequest,
  FirstInstallResult
} from './first-install'
import type { FontAssetResult } from './font-assets'
import type {
  FontCatalogFamily,
  FontCatalogPreview,
  FontCatalogPreviewRequest,
  FontFaceBytes,
  FontFacesRequest,
  FontLibraryAddRequest,
  FontLibraryEntry,
  FontLibraryIdRequest,
  FontLibraryImportRequest,
  FontLibraryResult,
  FontLibrarySnapshot
} from './font-library'
import type {
  SaveProgress,
  SaveToBoardRequest,
  SaveToBoardResult
} from './save-to-board'
import type { PreviewAssets } from './preview-assets'
import type {
  ConfigurationFileLoadValue,
  ConfigurationFileResult,
  ConfigurationFileSaveRequest,
  ConfigurationFileSaveValue
} from './configuration-files'
import type {
  ConfigLibraryResult,
  ConfigurationIdRequest,
  ConfigurationLibrary,
  ConfigurationPathRequest,
  RecentConfigurationValue,
  SavedConfigurationDocument
} from './config-library'
import type {
  PluginInput,
  PluginOwnAnswer,
  TelemetryBridgeStartRequest,
  TelemetryBridgeStatus,
  TelemetryInterest,
  TelemetrySimulation,
  TelemetrySnapshot
} from './telemetry-bridge'
import type {
  TemplateIdRequest,
  TemplateImportRequest,
  TemplateLibrary,
  TemplateReadValue,
  TemplateResult,
  TemplateSaveRequest,
  TemplateSummary
} from './templates'

export const APP_GET_INFO_CHANNEL = 'app:get-info' as const

export interface AppInfo {
  name: string
  version: string
  platform: string
}

export interface PitrigApi {
  getAppInfo: () => Promise<AppInfo>
  loadConfigurationFile: () => Promise<ConfigurationFileResult<ConfigurationFileLoadValue | null>>
  saveConfigurationFile: (
    request: ConfigurationFileSaveRequest
  ) => Promise<ConfigurationFileResult<ConfigurationFileSaveValue>>
  listConfigurations: () => Promise<ConfigLibraryResult<ConfigurationLibrary>>
  readSavedConfiguration: (
    request: ConfigurationIdRequest
  ) => Promise<ConfigLibraryResult<SavedConfigurationDocument>>
  deleteSavedConfiguration: (request: ConfigurationIdRequest) => Promise<ConfigLibraryResult<void>>
  readRecentConfiguration: (
    request: ConfigurationPathRequest
  ) => Promise<ConfigLibraryResult<RecentConfigurationValue>>
  forgetRecentConfiguration: (
    request: ConfigurationPathRequest
  ) => Promise<ConfigLibraryResult<void>>
  listTemplates: () => Promise<TemplateResult<TemplateLibrary>>
  readTemplate: (request: TemplateIdRequest) => Promise<TemplateResult<TemplateReadValue>>
  adoptTemplate: (request: TemplateIdRequest) => Promise<TemplateResult<OpenedDashboard>>
  openTemplateCredit: (request: TemplateIdRequest) => Promise<boolean>
  saveTemplate: (request: TemplateSaveRequest) => Promise<TemplateResult<TemplateSummary>>
  deleteTemplate: (request: TemplateIdRequest) => Promise<TemplateResult<void>>
  shareTemplate: (
    request: TemplateIdRequest
  ) => Promise<TemplateResult<DashboardShareSaveValue>>
  importTemplateFile: (
    request: TemplateImportRequest
  ) => Promise<TemplateResult<TemplateSummary | null>>
  listSerialPorts: () => Promise<DeviceResult<SerialPortSummary[]>>
  getDeviceState: () => Promise<DeviceState>
  connectDevice: (
    request: ConnectDeviceRequest
  ) => Promise<DeviceResult<DeviceState>>
  autoConnectDevice: () => Promise<DeviceResult<DeviceState>>
  cancelAutoConnect: () => Promise<DeviceResult<DeviceState>>
  disconnectDevice: () => Promise<DeviceResult<DeviceState>>
  readDeviceConfiguration: () => Promise<DeviceResult<DeviceState>>
  applyDeviceConfiguration: (
    request: DeviceConfigurationRequest
  ) => Promise<DeviceResult<DeviceConfigurationApplyResult>>
  saveToBoard: (request: SaveToBoardRequest) => Promise<SaveToBoardResult>
  resetDeviceConfiguration: () => Promise<DeviceResult<DeviceConfigurationResetResult>>
  rebootDevice: () => Promise<DeviceResult<DeviceState>>
  setDisplayPanel: (request: DeviceDisplayPanelRequest) => Promise<DeviceResult<DeviceState>>
  setDisplayRotation: (request: DeviceDisplayRotationRequest) => Promise<DeviceResult<DeviceState>>
  listFontLibrary: () => Promise<FontLibrarySnapshot>
  readFontFaces: (request: FontFacesRequest) => Promise<FontFaceBytes[]>
  importFontFace: (
    request: FontLibraryImportRequest
  ) => Promise<FontLibraryResult<FontLibraryEntry | null>>
  removeFontFace: (request: FontLibraryIdRequest) => Promise<FontLibraryResult<void>>
  listFontCatalog: () => Promise<FontCatalogFamily[]>
  previewFontCatalogFace: (
    request: FontCatalogPreviewRequest
  ) => Promise<FontCatalogPreview | null>
  addFontFromCatalog: (
    request: FontLibraryAddRequest
  ) => Promise<FontLibraryResult<FontLibraryEntry>>
  cancelFontUpload: () => Promise<FontAssetResult<void>>
  clearFontAssets: () => Promise<DeviceResult<DeviceState>>
  selectFirmwareSource: () => Promise<FirmwareUpdateResult<FirmwareSourceSelection | null>>
  cancelFirmwareUpload: () => Promise<FirmwareUpdateResult<void>>
  updateBoard: (request: BoardUpdateRequest) => Promise<BoardUpdateResult>
  installPitrig: (request: FirstInstallRequest) => Promise<FirstInstallResult>
  cancelPitrigInstall: () => Promise<void>
  getUpdateStatus: () => Promise<UpdateStatus>
  checkForUpdates: () => Promise<UpdateStatus>
  installAppUpdate: (request: InstallAppRequest) => Promise<boolean>
  takeUpdateEverything: () => Promise<UpdateEverythingStart | undefined>
  onUpdateEverything: (listener: () => void) => () => void
  openUpdatePage: (request: OpenUpdatePageRequest) => Promise<void>
  prepareReleaseFirmware: () => Promise<PrepareFirmwareResult>
  installSimHubPlugin: (request: InstallPluginRequest) => Promise<InstallPluginResult>
  onUpdateStatus: (listener: (status: UpdateStatus) => void) => () => void
  getUsageSettings: () => Promise<UsageSettings>
  setUsageSettings: (request: UsageSetRequest) => Promise<UsageSettings>
  getUiLanguage: () => Promise<UiLanguageSettings>
  setUiLanguage: (request: UiLanguageSetRequest) => Promise<UiLanguageSettings>
  restartForUiLanguage: () => Promise<boolean>
  selectImageSource: () => Promise<AssetResult<ImageSourceSelection | null>>
  cancelImageUpload: () => Promise<AssetResult<void>>
  clearImageAssets: () => Promise<DeviceResult<DeviceState>>
  readPreviewAssets: () => Promise<PreviewAssets>
  listImageLibrary: () => Promise<ImageLibrarySnapshot>
  addImagesToLibrary: (
    request: ImageLibraryAddRequest
  ) => Promise<AssetResult<ImageLibraryEntry[]>>
  removeLibraryImage: (request: ImageLibraryIdRequest) => Promise<AssetResult<boolean>>
  onImageLibraryChanged: (listener: (snapshot: ImageLibrarySnapshot) => void) => () => void
  inspectDashboardShare: (
    request: DashboardShareInspectRequest
  ) => Promise<DashboardFileResult<DashboardShareSummary>>
  saveDashboardShare: (
    request: DashboardShareRequest
  ) => Promise<DashboardFileResult<DashboardShareSaveValue>>
  onBoardUpdateProgress: (listener: (progress: BoardUpdateProgress) => void) => () => void
  onPitrigInstallProgress: (listener: (progress: FirstInstallProgress) => void) => () => void
  onSaveProgress: (listener: (progress: SaveProgress) => void) => () => void
  onFontLibraryChanged: (listener: (snapshot: FontLibrarySnapshot) => void) => () => void
  onDeviceStateChanged: (listener: (state: DeviceState) => void) => () => void
  boards: BoardsApi
  telemetryBridge: TelemetryBridgeApi
  draftKeeper: DraftKeeperApi
  problemReport: ProblemReportApi
}

export interface TelemetryBridgeApi {
  getStatus: () => Promise<TelemetryBridgeStatus>
  start: (request: TelemetryBridgeStartRequest) => Promise<DeviceResult<TelemetryBridgeStatus>>
  setInterest: (interest: TelemetryInterest) => Promise<void>
  simulate: (simulation: TelemetrySimulation) => Promise<void>
  onStatus: (listener: (status: TelemetryBridgeStatus) => void) => () => void
  onSnapshot: (listener: (snapshot: TelemetrySnapshot) => void) => () => void
  onInput: (listener: (input: PluginInput) => void) => () => void
  onOwnAnswer: (listener: (answer: PluginOwnAnswer) => void) => () => void
}
