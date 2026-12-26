import { useEffect, useLayoutEffect, useRef } from 'react'

import { PROFILE_BINDING } from '@shared/led-profiles'
import { TELEMETRY_CATALOG } from '@shared/telemetry-catalog'
import { sourceNameOf, sourceTexts } from '@shared/telemetry-derived'
import { telemetryBridge } from '@/features/telemetry/bridge-store'
import {
  GEAR_BINDING,
  gearText,
  simulatedValues,
  type SimulatorControl
} from './simulator-controls'
import { useSimulatorStore } from './simulator-store'

const SEND_MS = 50
const DECIMALS = 3

function entryOf(binding: string): (typeof TELEMETRY_CATALOG)[number] | undefined {
  return TELEMETRY_CATALOG.find(({ name }) => name === binding)
}

function textOf(binding: string, value: number): string {
  if (binding === GEAR_BINDING) return gearText(value)
  const type = entryOf(binding)?.type
  if (type === 'boolean') return value >= 1 ? '1' : '0'
  if (type === 'uint32' || type === 'int32') return String(Math.round(value))
  return String(Number(value.toFixed(DECIMALS)))
}

function payloadOf(texts: Iterable<readonly [string, string]>): string {
  return [...texts]
    .flatMap(([binding, text]) => {
      const wire = entryOf(binding)?.wireId
      return wire ? [`${wire};${text}\n`] : []
    })
    .join('')
}

function simulationPayload(
  controls: readonly SimulatorControl[],
  profile: number,
  values: Readonly<Record<string, number>>,
  sweeping: string | null,
  nowMs: number
): string {
  const shown = [...simulatedValues(controls, values, sweeping, nowMs)]
  const texts = new Map(shown.map(([binding, value]) => [binding, textOf(binding, value)]))
  return payloadOf(new Map([...texts, ...sourceTexts(texts), [PROFILE_BINDING, String(profile)]]))
}

function clearingPayload(bindings: readonly string[]): string {
  const sent = [PROFILE_BINDING, ...bindings].flatMap((binding) => [binding, sourceNameOf(binding)])
  return payloadOf([...new Set(sent)].map((binding) => [binding, '']))
}

export function useBoardSimulation(
  controls: readonly SimulatorControl[],
  profile: number,
  enabled: boolean
): void {
  const latest = useRef({ controls, profile })
  useLayoutEffect(() => {
    latest.current = { controls, profile }
  })
  const bindings = controls.map(({ binding }) => binding).join(',')

  useEffect(() => {
    if (!enabled) return undefined
    const bridge = telemetryBridge()
    const started = performance.now()
    const send = (): void => {
      const { values, sweeping, idle } = useSimulatorStore.getState()
      const shown = latest.current
      const elapsed = performance.now() - started
      const payload = idle
        ? ''
        : simulationPayload(shown.controls, shown.profile, values, sweeping, elapsed)
      void bridge.simulate({ payload, active: true })
    }
    send()
    const timer = window.setInterval(send, SEND_MS)
    return () => {
      window.clearInterval(timer)
      void bridge.simulate({ payload: clearingPayload(bindings.split(',')), active: false })
    }
  }, [bindings, enabled])
}
