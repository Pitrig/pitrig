import { create } from 'zustand'

import type { TelemetryBridgeApi } from '@shared/ipc'
import {
  idleBridgeStatus,
  type TelemetryBridgeStartRequest,
  type TelemetryBridgeStatus
} from '@shared/telemetry-bridge'
import {
  DEFAULT_BRIDGE_REQUEST,
  forgetBridgeRequest,
  storeBridgeRequest,
  storedBridgeRequest
} from './bridge-request'

const remembered = storedBridgeRequest()
let rememberedStarted = false

interface BridgeState {
  status: TelemetryBridgeStatus
  busy: boolean
  request: TelemetryBridgeStartRequest
}

export const useBridgeStore = create<BridgeState>(() => ({
  status: idleBridgeStatus(),
  busy: false,
  request: remembered ?? { ...DEFAULT_BRIDGE_REQUEST }
}))

export function setBridgeRequest(change: Partial<TelemetryBridgeStartRequest>): void {
  useBridgeStore.setState((current) => ({ request: { ...current.request, ...change } }))
}

export function telemetryBridge(): TelemetryBridgeApi {
  return window.pitrig.telemetryBridge
}

export function subscribeToTelemetryBridge(): () => void {
  const bridge = telemetryBridge()
  void bridge.getStatus().then((status) => {
    useBridgeStore.setState({ status })
    if (!remembered && status.running && status.simhubAddress) {
      setBridgeRequest({ port: status.port, simhubHost: status.simhubAddress })
    }
  })
  startRemembered()
  return bridge.onStatus((status) => useBridgeStore.setState({ status }))
}

export async function startTelemetryBridge(
  request: TelemetryBridgeStartRequest
): Promise<string | undefined> {
  useBridgeStore.setState({ busy: true, request })
  try {
    const result = await telemetryBridge().start(request)
    if (!result.ok) return result.error.message
    useBridgeStore.setState({ status: result.value })
    storeBridgeRequest(request)
    return undefined
  } finally {
    useBridgeStore.setState({ busy: false })
  }
}

export function resetTelemetryBridge(): Promise<string | undefined> {
  forgetBridgeRequest()
  return startTelemetryBridge({ ...DEFAULT_BRIDGE_REQUEST })
}

function startRemembered(): void {
  if (!remembered || rememberedStarted) return
  rememberedStarted = true
  void startTelemetryBridge(remembered)
}
