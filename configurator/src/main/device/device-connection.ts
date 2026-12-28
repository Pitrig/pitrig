import type { SerialPort } from 'serialport'

import type { SerialTrafficLog } from '../../shared/serial-traffic'
import type {
  DeviceActivity,
  DeviceConnection,
  DeviceError,
  DeviceResult,
  DeviceSession,
  DeviceState,
  SerialPortSummary
} from '../../shared/device'
import { ActiveLink, type ReleasedLink } from './active-link'
import { foundBoard, type BoardDirectory } from './boards/board-directory'
import { DeviceServiceError, failure, success, toDeviceError, toPortError } from './device-errors'
import { PortLeases } from './serial/port-leases'
import { openPortFor, type PortOpening } from './serial/port-opening'
import { PortRegistry, type PortRecord } from './serial/port-registry'
import type { SpeedList } from './serial/probe-speeds'
import { DeviceStateHolder } from './device-state'
import { closePort } from './serial/serial-port-lifecycle'
import type { SerialTrafficReporter } from './serial/serial-traffic-reporter'
import { identifyPitrig, probePitrig } from './device-probe'
import { reconnectToBoard, scanForDevice, type BoardLink } from './serial/device-scan'
import { usbPortKind } from '../../shared/usb-ports'
import { t } from '@shared/ui-text'

export interface OpenedDevice {
  port: SerialPort
  session: DeviceSession
  traffic: SerialTrafficReporter
}

export interface OpenOptions {
  token: number
  quiet?: boolean
  holdUntil?: number
  only?: string
}

export class ConnectionManager {
  readonly leases = new PortLeases()
  private readonly portRegistry = new PortRegistry()
  private readonly states: DeviceStateHolder
  private readonly link = new ActiveLink()
  private directory: BoardDirectory | undefined
  private pendingPort: SerialPort | undefined
  private operationToken = 0
  private readonly opening: PortOpening

  constructor(
    onStateChanged: (state: DeviceState) => void,
    onSerialTraffic?: (log: SerialTrafficLog) => void
  ) {
    this.states = new DeviceStateHolder(onStateChanged)
    this.opening = {
      leases: this.leases,
      onSerialTraffic,
      ensureCurrent: (token) => this.ensureCurrent(token),
      holdPending: (port) => {
        this.pendingPort = port
      },
      pending: () => this.pendingPort
    }
  }

  attachDirectory(directory: BoardDirectory, board: string | undefined): void {
    this.directory = directory
    this.states.markBoard(board)
    this.setState({ status: 'disconnected' })
  }

  getState(): DeviceState {
    return this.states.current
  }

  setState(state: DeviceState): void {
    this.states.set(state)
  }

  setActivity(activity: DeviceActivity | undefined): void {
    this.states.setActivity(activity)
  }

  get board(): string | undefined {
    return this.states.board
  }

  get port(): SerialPort | undefined {
    return this.link.port
  }

  get traffic(): SerialTrafficReporter | undefined {
    return this.link.traffic
  }

  isTransitioning(): boolean {
    return ['scanning', 'connecting', 'disconnecting'].includes(this.getState().status)
  }

  async listPorts(): Promise<DeviceResult<SerialPortSummary[]>> {
    try {
      const records = await this.refreshPortRegistry()
      return success(records.map(({ summary }) => summary))
    } catch (error) {
      return failure(toDeviceError(error))
    }
  }

  async refreshPortRegistry(): Promise<PortRecord[]> {
    return this.portRegistry.refresh()
  }

  startOperation(): number {
    return ++this.operationToken
  }

  async openWithToken(
    portId: string,
    baudRates: SpeedList,
    { token, quiet = false, holdUntil, only }: OpenOptions
  ): Promise<DeviceResult<DeviceState>> {
    if (this.port?.isOpen) {
      return failure({ code: 'busy', message: t('device.deviceConnection.aDeviceIsAlreadyConnected') })
    }

    const record = this.portRegistry.get(portId)
    if (!record) {
      const error: DeviceError = {
        code: 'port_missing',
        message: t('device.deviceConnection.theSelectedSerialPortIs')
      }
      if (!quiet) this.setState({ status: 'error', error })
      return failure(error)
    }

    const expected = this.directory?.at(record.path)
    if (expected !== undefined) this.states.markBoard(expected)
    this.setState({ status: 'connecting' })
    try {
      const opened = await this.openAndProbe(record, baudRates, token, holdUntil)
      const board = this.recognise(opened, record)
      if (only !== undefined && board !== only) return await this.handBackOther(opened, record)
      this.states.markBoard(board)
      this.attachActivePort(opened, record)
      return success(this.getState())
    } catch (error) {
      if (quiet) return failure(toPortError(error, record.summary.displayName))
      return this.finishFailedOperation(error, token, record.summary.displayName)
    }
  }

  async autoConnect(): Promise<DeviceResult<DeviceState>> {
    if (this.port?.isOpen) {
      return failure({ code: 'busy', message: t('device.deviceConnection.aDeviceIsAlreadyConnected') })
    }

    const token = ++this.operationToken
    this.setState({ status: 'scanning' })
    try {
      const match = await scanForDevice(this, token)
      this.setState({ status: 'connecting' })
      const opened = await this.openAndProbe(match.record, [match.baudRate], token)
      this.states.markBoard(this.recognise(opened, match.record))
      this.attachActivePort(opened, match.record)
      return success(this.getState())
    } catch (error) {
      return this.finishFailedOperation(error, token)
    }
  }

  async cancelAutoConnect(): Promise<DeviceResult<DeviceState>> {
    const { status } = this.getState()
    if (status !== 'scanning' && status !== 'connecting') return success(this.getState())
    ++this.operationToken
    const pending = this.pendingPort
    this.pendingPort = undefined
    await closePort(pending)
    this.leases.dropAll()
    this.setState({ status: 'disconnected' })
    return success(this.getState())
  }

  async closeDevicePorts(next: { board?: string } = { board: this.board }): Promise<void> {
    ++this.operationToken
    const { connection } = this.getState()
    const handback = connection && {
      baudRate: connection.baudRate,
      fields: this.leases.runningFields()
    }
    this.states.markBoard(next.board)
    const pending = this.pendingPort
    if (pending || this.port) this.setState({ status: 'disconnecting' })
    this.pendingPort = undefined
    const active = this.link.release()
    await Promise.all([closePort(pending), closePort(active?.port)])
    active?.traffic.flush()
    this.leases.handBack(connection?.path, handback)
    this.setState({ status: 'disconnected' })
  }

  releaseActivePort(): ReleasedLink | undefined {
    return this.link.release()
  }

  async reconnect(before: BoardLink): Promise<DeviceResult<DeviceState>> {
    return reconnectToBoard(this, before)
  }

  async openAndProbe(
    record: PortRecord,
    baudRates: SpeedList,
    token: number,
    holdUntil?: number
  ): Promise<OpenedDevice> {
    const opened = await openPortFor(this.opening, record, baudRates, token, probePitrig, holdUntil)
    return { port: opened.port, session: opened.value, traffic: opened.traffic }
  }

  async openAndIdentify(
    record: PortRecord,
    baudRate: number,
    token: number
  ): Promise<{ port: SerialPort; traffic: SerialTrafficReporter; boardId: string }> {
    const opened = await openPortFor(this.opening, record, [baudRate], token, identifyPitrig)
    return { port: opened.port, traffic: opened.traffic, boardId: opened.value.boardId }
  }

  private recognise({ port, session }: OpenedDevice, record: PortRecord): string | undefined {
    return this.directory?.recognise(foundBoard(record, session.info, port.baudRate), this.board)
  }

  private async handBackOther(
    { port, traffic }: OpenedDevice,
    record: PortRecord
  ): Promise<DeviceResult<DeviceState>> {
    const { baudRate } = port
    await closePort(port)
    traffic.flush()
    this.leases.handBack(record.path, { baudRate, fields: null })
    this.setState({ status: 'disconnected' })
    return failure({ code: 'cancelled', message: t('device.deviceConnection.deviceScanWasCancelled') })
  }

  private attachActivePort({ port, session, traffic }: OpenedDevice, record: PortRecord): void {
    this.leases.keepOnly(record.path)
    this.link.attach(
      { port, traffic },
      {
        onClose: () => this.lostPort(),
        onError: (error) => this.setState({ status: 'error', error: toDeviceError(error) })
      }
    )

    const connection: DeviceConnection = {
      portId: record.summary.id,
      path: record.path,
      displayName: record.summary.displayName,
      baudRate: port.baudRate,
      usb: usbPortKind(record.summary),
      ...(record.summary.vendorId ? { vendorId: record.summary.vendorId } : {}),
      ...(record.summary.productId ? { productId: record.summary.productId } : {})
    }
    this.setState({ status: 'connected', connection, session })
  }

  private lostPort(): void {
    this.leases.dropAll()
    if (this.board !== undefined) {
      this.setState({ status: 'disconnected' })
      this.directory?.lost()
      return
    }
    const message = t('device.deviceConnection.theSerialDeviceWasDisconnected')
    this.setState({ status: 'error', error: { code: 'serial_error', message } })
  }

  private finishFailedOperation(
    error: unknown,
    token: number,
    port?: string
  ): DeviceResult<DeviceState> {
    const deviceError = port === undefined ? toDeviceError(error) : toPortError(error, port)
    if (token === this.operationToken) {
      this.leases.dropAll()
      this.setState({ status: 'error', error: deviceError })
    }
    return failure(deviceError)
  }

  ensureCurrent(token: number): void {
    if (token !== this.operationToken) {
      throw new DeviceServiceError('cancelled', t('device.deviceConnection.deviceScanWasCancelled'))
    }
  }
}
