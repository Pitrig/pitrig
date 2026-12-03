import { boardName } from '@shared/board-names'
import { AUTOMATIC_BAUD_RATES, DEFAULT_BAUD_RATE, type SerialPortSummary } from '@shared/device'
import { t } from '@shared/ui-text'
import { usbPortKind, type UsbPortKind } from '@shared/usb-ports'
import { useBridgeStore } from '@/features/telemetry/bridge-store'
import type { PortChoice } from './update-all-ask'

const KIND_ORDER: readonly UsbPortKind[] = ['pitrig', 'bridge', 'usb_jtag', 'other']

export async function updatePorts(tried: ReadonlySet<string>): Promise<PortChoice[]> {
  const [listed, state] = await Promise.all([
    window.pitrig.listSerialPorts(),
    window.pitrig.getDeviceState()
  ])
  if (!listed.ok) throw new Error(listed.error.message)
  const connectedPath = state.session ? state.connection?.path : undefined
  const connectedBoard = state.session ? boardName(state.session.info.boardId) : undefined
  return listed.value
    .filter((port) => port.vendorId !== undefined && !tried.has(port.path))
    .sort((left, right) => rank(left) - rank(right))
    .map((port) => choiceOf(port, port.path === connectedPath ? connectedBoard : undefined))
    .sort((left, right) => Number(right.recognised) - Number(left.recognised))
}

export function suggestedPort(ports: readonly PortChoice[]): string | undefined {
  const connected = ports.find((port) => port.connected)
  if (connected) return connected.portId
  const recognised = ports.filter((port) => port.recognised)
  return recognised.length === 1 ? recognised[0]?.portId : undefined
}

function rank(port: SerialPortSummary): number {
  return KIND_ORDER.indexOf(usbPortKind(port))
}

function choiceOf(port: SerialPortSummary, connectedBoard: string | undefined): PortChoice {
  const kind = usbPortKind(port)
  const fed = useBridgeStore
    .getState()
    .status.plugin?.boards.find(({ path }) => path.toLowerCase() === port.path.toLowerCase())
  const known = connectedBoard ?? (fed?.board ? boardName(fed.board) : undefined)
  return {
    portId: port.id,
    path: port.path,
    displayName: port.displayName,
    hint: known ?? t(`updates.all.portKind.${kind}`),
    recognised: known !== undefined || kind === 'pitrig',
    connected: connectedBoard !== undefined,
    likely: known !== undefined || kind === 'pitrig' || kind === 'bridge',
    rates: fed?.board ? [fed.baudRate] : ratesOf(kind)
  }
}

function ratesOf(kind: UsbPortKind): readonly number[] {
  return kind === 'pitrig' || kind === 'usb_jtag' ? [DEFAULT_BAUD_RATE] : AUTOMATIC_BAUD_RATES
}
