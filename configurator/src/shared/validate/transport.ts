import {
  TELEMETRY_TRANSPORT_ID_VALUES,
  type ApplicationConfiguration
} from '../configuration-schema'
import { BOARD_PROFILES, type PitrigBoardId } from '../device'
import { t } from '../ui-text'

const MINIMUM_BAUD_RATE = 9_600
const MAXIMUM_BAUD_RATE = 2_000_000
const UART_PORT_COUNT = 3
const UART_TX_PIN = 43
const UART_RX_PIN = 44

export function findTransportError(
  configuration: ApplicationConfiguration
): string | undefined {
  const transport = configuration.telemetry_transport
  if (transport === undefined) return undefined
  const id = transport.id
  if (id !== undefined && !TELEMETRY_TRANSPORT_ID_VALUES.includes(id)) {
    return t('validation.transport.telemetryTransportIdIsId', { id: JSON.stringify(id), join: TELEMETRY_TRANSPORT_ID_VALUES.join(', ') })
  }
  const board = configuration.board as PitrigBoardId | undefined
  const profile = board ? BOARD_PROFILES[board] : undefined
  if (id === 'native_usb_cdc' && profile && !profile.transports.nativeUsbCdc) {
    return t('validation.transport.thisBoardHasNoNative')
  }
  const resolved =
    (id ?? 'board_default') === 'board_default' && profile
      ? profile.transports.nativeUsbCdc ? 'native_usb_cdc' : 'uart'
      : id
  if (resolved === 'uart') {
    if (profile && !profile.transports.uart) {
      return t('validation.transport.thisBoardHasNoUart')
    }
    const baudRate = transport.uart?.baud_rate
    if (
      baudRate !== undefined &&
      (!Number.isFinite(baudRate) ||
        baudRate < MINIMUM_BAUD_RATE ||
        baudRate > MAXIMUM_BAUD_RATE)
    ) {
      return t('validation.transport.theUartRunsAtBaudrate', { baudRate: baudRate, mINIMUM_BAUD_RATE: MINIMUM_BAUD_RATE, mAXIMUM_BAUD_RATE: MAXIMUM_BAUD_RATE })
    }
    const uart = transport.uart
    const port = uart?.port ?? 0
    if (
      !Number.isInteger(port) ||
      port < 0 ||
      port >= UART_PORT_COUNT ||
      (uart?.tx_pin ?? UART_TX_PIN) !== UART_TX_PIN ||
      (uart?.rx_pin ?? UART_RX_PIN) !== UART_RX_PIN
    ) {
      return t('validation.transport.theUartOnThisBoardIs', { txPin: UART_TX_PIN, rxPin: UART_RX_PIN })
    }
  }
  return undefined
}
