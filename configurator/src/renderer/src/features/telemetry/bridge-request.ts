import {
  LINK_DEFAULT_PORT,
  LINK_DEFAULT_SIMHUB_HOST,
  LINK_SOURCE_PORT,
  type TelemetryBridgeStartRequest
} from '@shared/telemetry-bridge'

const STORAGE_KEY = 'pitrig.telemetryBridge.connection'
const PORT_MINIMUM = 1_024
const PORT_MAXIMUM = 65_535
const HOST_LIMIT = 255

export const DEFAULT_BRIDGE_REQUEST: Readonly<TelemetryBridgeStartRequest> = {
  port: LINK_DEFAULT_PORT,
  simhubHost: LINK_DEFAULT_SIMHUB_HOST,
  simhubPort: LINK_SOURCE_PORT
}

export function storedBridgeRequest(): TelemetryBridgeStartRequest | undefined {
  if (!import.meta.env.DEV) return undefined
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw === null) return undefined
    const { port, simhubHost, simhubPort } = JSON.parse(
      raw
    ) as Partial<TelemetryBridgeStartRequest>
    if (!isPort(port) || !isPort(simhubPort)) return undefined
    if (typeof simhubHost !== 'string' || simhubHost.length > HOST_LIMIT) return undefined
    return { port, simhubHost, simhubPort }
  } catch {
    return undefined
  }
}

export function storeBridgeRequest(request: TelemetryBridgeStartRequest): void {
  if (!import.meta.env.DEV) return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(request))
  } catch {
  }
}

export function forgetBridgeRequest(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
  }
}

function isPort(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= PORT_MINIMUM &&
    value <= PORT_MAXIMUM
  )
}
