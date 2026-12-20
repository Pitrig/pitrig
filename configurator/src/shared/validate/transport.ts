import {
  FIELD_RANGES,
  TELEMETRY_TRANSPORT_ID_VALUES,
  type ApplicationConfiguration
} from '../configuration-schema'
import { BOARD_PROFILES, type BoardProfile, type PitrigBoardId } from '../device'
import { t } from '../ui-text'
import { shownId } from './values'

const BAUD_RATE = FIELD_RANGES.UartTelemetryConfiguration?.find((range) => range.key === 'baud_rate')
const MINIMUM_BAUD_RATE = BAUD_RATE?.minimum ?? 0
const MAXIMUM_BAUD_RATE = BAUD_RATE?.maximum ?? 0
const UART_PORT_COUNT = 3
export const UART_TX_PIN = 43
export const UART_RX_PIN = 44

type Transport = NonNullable<ApplicationConfiguration['telemetry_transport']>

function profileOf(configuration: ApplicationConfiguration): BoardProfile | undefined {
  const board = configuration.board as PitrigBoardId | undefined
  return board ? BOARD_PROFILES[board] : undefined
}

function findBaudError(
  transport: Transport,
  profile: BoardProfile | undefined,
  whole: boolean
): string | undefined {
  if (profile && !profile.transports.uart) {
    return t('validation.transport.thisBoardHasNoUart')
  }
  const baudRate = transport.uart?.baud_rate
  if (baudRate === undefined) return undefined
  const counted = whole ? Number.isInteger(baudRate) : Number.isFinite(baudRate)
  return counted && baudRate >= MINIMUM_BAUD_RATE && baudRate <= MAXIMUM_BAUD_RATE
    ? undefined
    : t('validation.transport.theUartRunsAtBaudrate', { baudRate: baudRate, mINIMUM_BAUD_RATE: MINIMUM_BAUD_RATE, mAXIMUM_BAUD_RATE: MAXIMUM_BAUD_RATE })
}

export function findTransportError(
  configuration: ApplicationConfiguration
): string | undefined {
  const transport = configuration.telemetry_transport
  if (transport === undefined) return undefined
  const id = transport.id
  if (id !== undefined && !TELEMETRY_TRANSPORT_ID_VALUES.includes(id)) {
    return t('validation.transport.telemetryTransportIdIsId', { id: shownId(id), join: TELEMETRY_TRANSPORT_ID_VALUES.join(', ') })
  }
  const profile = profileOf(configuration)
  if (id === 'native_usb_cdc' && profile && !profile.transports.nativeUsbCdc) {
    return t('validation.transport.thisBoardHasNoNative')
  }
  return id === 'uart' ? findBaudError(transport, profile, false) : undefined
}

export function findTransportDraftError(
  configuration: ApplicationConfiguration
): string | undefined {
  const transport = configuration.telemetry_transport
  if (transport === undefined) return undefined
  const profile = profileOf(configuration)
  const id = transport.id ?? 'board_default'
  const resolved =
    id === 'board_default' && profile
      ? profile.transports.nativeUsbCdc ? 'native_usb_cdc' : 'uart'
      : id
  if (resolved !== 'uart') return undefined
  const baudError = findBaudError(transport, profile, true)
  if (baudError) return baudError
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
  return undefined
}
