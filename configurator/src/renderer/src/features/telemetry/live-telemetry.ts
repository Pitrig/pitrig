import { useSyncExternalStore } from 'react'
import { TELEMETRY_IDLE_MS } from '@shared/configuration-schema'
import { deriveValue, derivedEntryOf } from '@shared/telemetry-derived'

import {
  emptySnapshot,
  slotOfName,
  valueOfSlot,
  type TelemetrySnapshot
} from '@shared/telemetry-bridge'
import { UNAVAILABLE, type TelemetryValue } from '@shared/telemetry-value'
import { sentBinding } from '@/features/own-fields/own-watch'
import { telemetryBridge } from './bridge-store'

const SLOW_INTERVAL_MS = 100

let table: TelemetrySnapshot = emptySnapshot()
let live = false
let stale = false
let receiving = false
let lastSnapshotAt = Number.NEGATIVE_INFINITY
let frameRevision = 0
let slowRevision = 0
let framePending = false

const frameListeners = new Set<() => void>()
const slowListeners = new Set<() => void>()

function notify(listeners: ReadonlySet<() => void>): void {
  for (const listener of listeners) listener()
}

function bumpFrame(): void {
  frameRevision += 1
  notify(frameListeners)
}

function onFrame(): void {
  framePending = false
  bumpFrame()
}

function receive(snapshot: TelemetrySnapshot): void {
  table = snapshot
  live = snapshot.live
  stale = false
  lastSnapshotAt = performance.now()
  if (framePending) return
  framePending = true
  requestAnimationFrame(onFrame)
}

function clear(): void {
  if (!live) return
  live = false
  stale = false
  table = emptySnapshot()
  bumpFrame()
}

function markStaleWhenIdle(): void {
  const idle = !receiving && performance.now() - lastSnapshotAt >= TELEMETRY_IDLE_MS
  if (stale === (live && idle)) return
  stale = live && idle
  bumpFrame()
}

export function startLiveTelemetry(): () => void {
  const bridge = telemetryBridge()
  const stopSnapshots = bridge.onSnapshot(receive)
  const stopStatus = bridge.onStatus((status) => {
    receiving = status.receiving
    if (!status.running) clear()
  })
  let slowFrame = frameRevision
  const slowTimer = window.setInterval(() => {
    markStaleWhenIdle()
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

export function telemetryIsCurrent(): boolean {
  return live && !stale
}

export function readLiveValue(binding: string | undefined): TelemetryValue {
  if (!live || binding === undefined) return UNAVAILABLE
  const derived = derivedEntryOf(binding)
  if (derived?.derived) return deriveValue(derived, readLiveValue(derived.derived.from))
  const slot = slotOfName(sentBinding(binding))
  return slot === undefined ? UNAVAILABLE : valueOfSlot(table, slot)
}

export function liveElapsedMs(): number {
  return performance.now()
}
