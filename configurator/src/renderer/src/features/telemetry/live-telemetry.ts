import { useSyncExternalStore } from 'react'
import { deriveValue, derivedEntryOf } from '@shared/telemetry-derived'

import {
  emptySnapshot,
  slotOfName,
  valueOfSlot,
  type TelemetrySnapshot
} from '@shared/telemetry-bridge'
import { UNAVAILABLE, type TelemetryValue } from '@shared/telemetry-value'
import { telemetryBridge } from './bridge-store'

const SLOW_INTERVAL_MS = 100

let table: TelemetrySnapshot = emptySnapshot()
let live = false
let frameRevision = 0
let slowRevision = 0
let framePending = false

const frameListeners = new Set<() => void>()
const slowListeners = new Set<() => void>()

function notify(listeners: ReadonlySet<() => void>): void {
  for (const listener of listeners) listener()
}

function onFrame(): void {
  framePending = false
  frameRevision += 1
  notify(frameListeners)
}

function receive(snapshot: TelemetrySnapshot): void {
  table = snapshot
  live = snapshot.live
  if (framePending) return
  framePending = true
  requestAnimationFrame(onFrame)
}

function clear(): void {
  if (!live) return
  live = false
  table = emptySnapshot()
  frameRevision += 1
  notify(frameListeners)
}

export function startLiveTelemetry(): () => void {
  const bridge = telemetryBridge()
  const stopSnapshots = bridge.onSnapshot(receive)
  const stopStatus = bridge.onStatus((status) => {
    if (!status.running) clear()
  })
  let slowFrame = frameRevision
  const slowTimer = window.setInterval(() => {
    if (slowFrame === frameRevision) return
    slowFrame = frameRevision
    slowRevision += 1
    notify(slowListeners)
  }, SLOW_INTERVAL_MS)
  return () => {
    stopSnapshots()
    stopStatus()
    window.clearInterval(slowTimer)
  }
}

export function useLiveRevision(): number {
  return useSyncExternalStore(
    (listener) => {
      frameListeners.add(listener)
      return () => frameListeners.delete(listener)
    },
    () => frameRevision
  )
}

export function useSlowRevision(): number {
  return useSyncExternalStore(
    (listener) => {
      slowListeners.add(listener)
      return () => slowListeners.delete(listener)
    },
    () => slowRevision
  )
}

export function telemetryIsLive(): boolean {
  return live
}

export function readLiveValue(binding: string | undefined): TelemetryValue {
  if (!live || binding === undefined) return UNAVAILABLE
  const derived = derivedEntryOf(binding)
  if (derived?.derived) return deriveValue(derived, readLiveValue(derived.derived.from))
  const slot = slotOfName(binding)
  return slot === undefined ? UNAVAILABLE : valueOfSlot(table, slot)
}

export function liveElapsedMs(): number {
  return performance.now()
}
