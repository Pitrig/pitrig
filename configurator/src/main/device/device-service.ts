import { type SerialTrafficLog } from '../../shared/serial-traffic'
import type {
  ConnectDeviceRequest,
  DeviceActivity,
  DeviceConfigurationResetResult,
  DeviceConfigurationApplyResult,
  DeviceConfigurationSaveResult,
  DeviceError,
  DeviceResult,
  DeviceState,
  SerialPortSummary
} from '../../shared/device'
import type { ConfigurationDocumentId } from '../../shared/configuration-schema'
import type { AssetUploadProgress } from '../../shared/asset-upload'
import type { FontUploadProgress } from '../../shared/font-assets'
import type { InstalledImage } from '../../shared/image-assets'
import { DeviceServiceError, failure, success } from './device-errors'
import {
  applyDeviceConfiguration,
  readDeviceConfiguration,
  resetDeviceConfiguration,
  saveDeviceConfiguration,
  validateDeviceConfiguration
} from './protocol/device-config-commands'
import { rebootBoard, restartAfter } from './board-restart'
import { BoardDesk, type BoardDeskOptions } from './boards/board-desk'
import { ConnectionManager, type OpenedDevice } from './device-connection'
import { DeviceHeartbeat } from './device-heartbeat'
import { LinkOwner } from './link-owner'
import { claimPortForInstall, type InstallClaim } from './install-claim'
import type { BoardLink } from './serial/device-scan'
import type { PortClaims } from './serial/port-leases'
import { STARTING_MS } from './serial/probe-speeds'
import { sentTraffic } from './serial/serial-traffic-reporter'
import {
  advanceFirmwareSession,
  advanceFontSession,
  advanceImageSession,
  clearFontPackage,
  clearImagePackage,
  uploadPackage
} from './uploads/device-uploads'
import { sendControlCommand, writeDisplayPanel, writeDisplayRotation, type BoardWrite } from './protocol/pitrig-protocol'
import { BoardDocumentReads } from './protocol/board-document-reads'
import { t } from '@shared/ui-text'
import type { DeviceDisplayPanel } from '@shared/display-panel'
import type { DisplayRotation } from '@shared/display-rotation'

export class DeviceService {
  private readonly connection: ConnectionManager
  private readonly owner: LinkOwner
  private readonly heartbeat: DeviceHeartbeat
  private boards: BoardDesk | undefined
  readonly documents: BoardDocumentReads

  constructor(
    onStateChanged: (state: DeviceState) => void,
    onSerialTraffic?: (log: SerialTrafficLog) => void
  ) {
    this.connection = new ConnectionManager(onStateChanged, onSerialTraffic)
    this.owner = new LinkOwner(this.connection)
    this.heartbeat = new DeviceHeartbeat(this.connection, this.owner)
    this.documents = new BoardDocumentReads(this.owner)
    this.heartbeat.start()
  }

  getState(): DeviceState {
    return this.connection.getState()
  }

  attachPortClaims(claims: PortClaims): void {
    this.connection.leases.attach(claims)
  }

  openBoards(options: BoardDeskOptions): BoardDesk {
    this.boards = new BoardDesk(this.connection, this.owner, options)
    return this.boards
  }

  async listPorts(): Promise<DeviceResult<SerialPortSummary[]>> {
    return this.connection.listPorts()
  }

  async connect(request: ConnectDeviceRequest): Promise<DeviceResult<DeviceState>> {
    const { portId, baudRate, waitForStart } = request
    await this.boards?.interrupt()
    return this.stateOperation('connect', () =>
      this.connection.openWithToken(portId, [baudRate], {
        token: this.connection.startOperation(),
        holdUntil: waitForStart ? Date.now() + STARTING_MS : undefined
      })
    )
  }

  async autoConnect(): Promise<DeviceResult<DeviceState>> {
    return this.stateOperation('connect', () => this.connection.autoConnect())
  }

  async cancelAutoConnect(): Promise<DeviceResult<DeviceState>> {
    const activity = this.owner.activity
    if (activity !== undefined && activity !== 'connect' && activity !== 'restart') {
      return failure(this.owner.busyWith(activity))
    }
    return this.connection.cancelAutoConnect()
  }

  async disconnect(): Promise<DeviceResult<DeviceState>> {
    await this.boards?.interrupt()
    return this.stateOperation('disconnect', async () => {
      await this.connection.closeDevicePorts()
      return success(this.getState())
    })
  }

  async readConfiguration(): Promise<DeviceResult<DeviceState>> {
    return readDeviceConfiguration(this.connection, this.owner)
  }

  async applyConfiguration(
    json: string,
    documents?: ConfigurationDocumentId[]
  ): Promise<DeviceResult<DeviceConfigurationApplyResult>> {
    return applyDeviceConfiguration(this.owner, json, documents)
  }

  async validateConfiguration(
    json: string,
    documents: ConfigurationDocumentId[]
  ): Promise<DeviceResult<ConfigurationDocumentId[]>> {
    return validateDeviceConfiguration(this.owner, json, documents)
  }

  async saveConfiguration(
    json: string,
    documents?: ConfigurationDocumentId[]
  ): Promise<DeviceResult<DeviceConfigurationSaveResult>> {
    return saveDeviceConfiguration(this.connection, this.owner, json, documents)
  }

  async resetConfiguration(
    document?: ConfigurationDocumentId
  ): Promise<DeviceResult<DeviceConfigurationResetResult>> {
    return resetDeviceConfiguration(this.connection, this.owner, document)
  }

  async sendCommandLine(
    line: string,
    options: { poll?: boolean } = {}
  ): Promise<DeviceResult<string[]> | undefined> {
    const send = async ({ port, traffic }: OpenedDevice): Promise<DeviceResult<string[]>> =>
      success(await sendControlCommand(port, line, sentTraffic(traffic)))
    return options.poll ? this.owner.poll(send) : this.owner.command(send)
  }

  writeTelemetry(text: string | Uint8Array, onWritten?: (error?: Error) => void): boolean {
    const port = this.connection.port
    if (!port || this.connection.isTransitioning()) return false
    return this.owner.writeTelemetry(port, text, onWritten)
  }

  telemetryLinkAvailable(): boolean {
    return Boolean(this.connection.port?.isOpen) && !this.connection.isTransitioning()
  }

  relayAvailable(): boolean {
    return this.telemetryLinkAvailable() && this.owner.free
  }

  async clearImages(): Promise<DeviceResult<DeviceState>> {
    return clearImagePackage(this.connection, this.owner)
  }

  async clearFonts(): Promise<DeviceResult<DeviceState>> {
    return clearFontPackage(this.connection, this.owner)
  }

  async reboot(): Promise<DeviceResult<DeviceState>> {
    return rebootBoard(this.connection, this.owner)
  }

  async uploadFonts(
    packageBytes: Uint8Array,
    onProgress: (progress: FontUploadProgress) => void,
    signal: AbortSignal,
    payloadCrc?: number
  ): Promise<void> {
    return uploadPackage(
      this.connection,
      this.owner,
      { command: 'FONT', label: t('device.deviceService.font') },
      packageBytes,
      onProgress,
      signal,
      (session, bytes) => advanceFontSession(session, bytes, payloadCrc)
    )
  }

  async uploadImages(
    packageBytes: Uint8Array,
    onProgress: (progress: AssetUploadProgress) => void,
    signal: AbortSignal,
    installed: readonly InstalledImage[] = []
  ): Promise<void> {
    return uploadPackage(
      this.connection,
      this.owner,
      { command: 'IMAGE', label: t('device.deviceService.image') },
      packageBytes,
      onProgress,
      signal,
      (session, bytes) => advanceImageSession(session, bytes, installed)
    )
  }

  async uploadFirmware(
    packageBytes: Uint8Array,
    onProgress: (progress: AssetUploadProgress) => void,
    signal: AbortSignal
  ): Promise<void> {
    return uploadPackage(
      this.connection,
      this.owner,
      { command: 'FW', label: t('device.deviceService.firmware') },
      packageBytes,
      onProgress,
      signal,
      (session) => advanceFirmwareSession(session)
    )
  }

  async dispose(): Promise<void> {
    this.heartbeat.stop()
    await this.boards?.stop()
    await this.connection.closeDevicePorts()
  }

  async operation<T>(
    activity: DeviceActivity,
    work: () => Promise<T>,
    refused: (error: DeviceError) => T
  ): Promise<T> {
    return this.owner.operation(activity, work, refused)
  }

  whenIdle(): Promise<void> {
    return this.owner.whenIdle()
  }

  async claimForInstall<T>(portId: string, work: (claim: InstallClaim) => Promise<T>): Promise<T> {
    await this.boards?.interrupt()
    return this.operation(
      'install',
      () => claimPortForInstall(this.connection, portId, work),
      (error) => {
        throw new DeviceServiceError(error.code, error.message)
      }
    )
  }

  async reconnect(before: BoardLink): Promise<DeviceResult<DeviceState>> {
    return this.stateOperation('connect', () => this.connection.reconnect(before))
  }

  async rebootAndReconnect(): Promise<DeviceResult<DeviceState>> {
    return this.restartAfter()
  }

  async setDisplayPanel(panel: DeviceDisplayPanel): Promise<DeviceResult<DeviceState>> {
    return this.restartAfter((port, onTraffic) => writeDisplayPanel(port, panel, onTraffic))
  }

  async setDisplayRotation(rotation: DisplayRotation): Promise<DeviceResult<DeviceState>> {
    return this.restartAfter((port, onTraffic) => writeDisplayRotation(port, rotation, onTraffic))
  }

  private async restartAfter(write?: BoardWrite): Promise<DeviceResult<DeviceState>> {
    return this.stateOperation('restart', () => restartAfter(this.connection, this.owner, write))
  }

  private async stateOperation(
    activity: DeviceActivity,
    work: () => Promise<DeviceResult<DeviceState>>
  ): Promise<DeviceResult<DeviceState>> {
    return this.owner.operation(activity, work, (error) => failure(error))
  }
}
