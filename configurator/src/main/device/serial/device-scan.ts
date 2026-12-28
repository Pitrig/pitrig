import {
  type DeviceBoardChoice,
  type DeviceConnection,
  type DeviceError,
  type DeviceResult,
  type DeviceSession,
  type DeviceState
} from '../../../shared/device'
import { DeviceServiceError, failure, toDeviceError, toPortError } from '../device-errors'
import { samePort } from './port-leases'
import { dropsDuringRestart, serialIdentity, type PortRecord } from './port-registry'
import { speedsAfterRestart } from './probe-speeds'
import { planScan } from './scan-plan'
import { closePort } from './serial-port-lifecycle'
import type { ConnectionManager } from '../device-connection'
import { usbPortKind } from '../../../shared/usb-ports'
import { t } from '@shared/ui-text'

interface Match {
  record: PortRecord
  baudRate: number
  boardId?: string
}

export interface BoardLink {
  connection: DeviceConnection
  session?: DeviceSession
}

export type PortFinder = (records: readonly PortRecord[]) => PortRecord | undefined

function choiceOf(match: Match): DeviceBoardChoice {
  return {
    portId: match.record.summary.id,
    displayName: match.record.summary.displayName,
    baudRate: match.baudRate,
    boardId: match.boardId ?? ''
  }
}

function scanFailure(matches: readonly Match[], blocked: readonly DeviceError[]): DeviceServiceError {
  const first = blocked[0]
  if (matches.length > 1) {
    return new DeviceServiceError(
      'multiple_devices',
      t('device.deviceScan.multiplePitrigDevicesWereFound'),
      undefined,
      matches.map(choiceOf)
    )
  }
  if (first) return new DeviceServiceError(first.code, first.message, undefined, undefined, first.port)
  return new DeviceServiceError('no_device', t('device.deviceScan.noCompatiblePitrigDeviceResponded'))
}

export async function scanForDevice(
  connection: ConnectionManager,
  token: number
): Promise<Match> {
  const records = await connection.refreshPortRegistry()
  connection.ensureCurrent(token)
  const plan = planScan(records)
  if (plan.ports.length === 0) {
    const code = records.some(({ summary }) => usbPortKind(summary) === 'usb_jtag') ? 'no_device' : 'no_port'
    throw new DeviceServiceError(code, t('device.deviceScan.noUsbSerialPortsWere'))
  }

  const matches: Match[] = []
  const blockedErrors: DeviceError[] = []
  const finished = new Set<string>()
  const started = new Set<string>()
  for (const board of connection.leases.pluginBoards()) {
    const held = plan.ports.find((record) => samePort(board.path, record.path))
    if (held) {
      matches.push({ record: held, baudRate: board.baudRate, boardId: board.board })
      finished.add(held.path)
    }
  }
  const planned = plan.ports.filter((record) => !finished.has(record.path)).length

  for (const { record, baudRate } of plan.tries) {
    if (finished.has(record.path)) continue
    connection.ensureCurrent(token)
    started.add(record.path)
    connection.setState({
      status: 'scanning',
      scan: {
        displayName: record.summary.displayName,
        baudRate,
        attempt: started.size,
        totalAttempts: planned
      }
    })

    try {
      const opened = await connection.openAndIdentify(record, baudRate, token)
      await closePort(opened.port)
      opened.traffic.flush()
      matches.push({ record, baudRate, boardId: opened.boardId })
      finished.add(record.path)
    } catch (error) {
      connection.ensureCurrent(token)
      const deviceError = toPortError(error, record.summary.displayName)
      if (deviceError.code === 'cancelled') {
        throw error
      }
      if (deviceError.code === 'port_busy' || deviceError.code === 'permission_denied') {
        if (usbPortKind(record.summary) !== 'other') blockedErrors.push(deviceError)
        finished.add(record.path)
      }
    }
  }

  connection.ensureCurrent(token)
  const match = matches[0]
  if (!match || matches.length > 1) throw scanFailure(matches, blockedErrors)
  return match
}

const RECONNECT_GONE_MS = 2_500
const RECONNECT_TIMEOUT_MS = 30_000
const RECONNECT_POLL_MS = 100
const RECONNECT_RETRY_MS = 250
const RECONNECT_HOLD_MS = 15_000
const RECONNECT_MAXIMUM_ATTEMPTS = 20

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

export async function reconnectToBoard(
  manager: ConnectionManager,
  before: BoardLink
): Promise<DeviceResult<DeviceState>> {
  const token = manager.startOperation()
  manager.setState({ status: 'connecting' })
  try {
    return await attemptReconnect(manager, before, token)
  } catch (error) {
    return failure(toDeviceError(error))
  }
}

async function attemptReconnect(
  manager: ConnectionManager,
  { connection, session }: BoardLink,
  token: number
): Promise<DeviceResult<DeviceState>> {
  const wanted = serialIdentity(connection.path)
  const speeds = speedsAfterRestart(connection, session)
  const find = async (): Promise<PortRecord | undefined> => {
    try {
      const records = await manager.refreshPortRegistry()
      return records.find((candidate) => serialIdentity(candidate.path) === wanted)
    } catch {
      return undefined
    }
  }
  let record = await find()
  manager.ensureCurrent(token)
  if (record && dropsDuringRestart(record.summary)) {
    const gone = Date.now() + RECONNECT_GONE_MS
    while (record && Date.now() < gone) {
      await delay(RECONNECT_POLL_MS)
      manager.ensureCurrent(token)
      record = await find()
      manager.ensureCurrent(token)
    }
  }

  const deadline = Date.now() + RECONNECT_TIMEOUT_MS
  let attempts = 0
  while (Date.now() < deadline && attempts < RECONNECT_MAXIMUM_ATTEMPTS) {
    if (record) {
      attempts += 1
      const connected = await manager.openWithToken(record.summary.id, speeds, {
        token,
        quiet: true,
        holdUntil: Date.now() + RECONNECT_HOLD_MS
      })
      if (connected.ok) return connected
      manager.ensureCurrent(token)
    }
    await delay(record ? RECONNECT_RETRY_MS : RECONNECT_POLL_MS)
    manager.ensureCurrent(token)
    record = await find()
    manager.ensureCurrent(token)
  }
  const error: DeviceError = {
    code: 'port_missing',
    message: t('device.deviceScan.theBoardRestartedButDid')
  }
  manager.leases.dropAll()
  manager.setState({ status: 'error', error })
  return failure(error)
}

const INSTALL_POLL_MS = 500

export async function connectWhenReady(
  manager: ConnectionManager,
  find: PortFinder,
  baudRate: number,
  deadline: number,
  signal: AbortSignal
): Promise<DeviceResult<DeviceState>> {
  const token = manager.startOperation()
  manager.setState({ status: 'connecting' })
  try {
    while (Date.now() < deadline && !signal.aborted) {
      const record = find(await manager.refreshPortRegistry().catch(() => []))
      manager.ensureCurrent(token)
      if (record) {
        const holdUntil = Math.min(deadline, Date.now() + RECONNECT_HOLD_MS)
        const connected = await manager.openWithToken(record.summary.id, [baudRate], {
          token,
          quiet: true,
          holdUntil
        })
        if (connected.ok) return connected
        manager.ensureCurrent(token)
      }
      await delay(INSTALL_POLL_MS)
      manager.ensureCurrent(token)
    }
  } catch (error) {
    manager.setState({ status: 'disconnected' })
    return failure(toDeviceError(error))
  }
  manager.setState({ status: 'disconnected' })
  return failure({ code: 'port_missing', message: t('device.deviceScan.theBoardRestartedButDid') })
}
