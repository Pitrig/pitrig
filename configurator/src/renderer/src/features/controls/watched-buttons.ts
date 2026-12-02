import { arrayOf } from '@shared/configuration-access'
import type { DeviceConfiguration } from '@shared/device'

const BUTTON_INPUT_FIELD = 'input.buttons'

interface WatchedRule {
  op?: unknown
  value?: unknown
}

interface WatchingRecord {
  source?: { binding?: unknown }
  condition_source?: { binding?: unknown }
  conditions?: WatchedRule[]
  color_rules?: WatchedRule[]
}

function collectWatched(value: unknown, found: Set<number>): void {
  if (Array.isArray(value)) {
    for (const entry of value) collectWatched(entry, found)
    return
  }
  if (value === null || typeof value !== 'object') return
  const record = value as WatchingRecord
  const bindings = [record.source?.binding, record.condition_source?.binding]
  if (bindings.includes(BUTTON_INPUT_FIELD)) {
    for (const rule of [...arrayOf(record.conditions), ...arrayOf(record.color_rules)]) {
      if (rule?.op === 'bit_set' && typeof rule.value === 'number') found.add(rule.value)
    }
  }
  for (const entry of Object.values(record)) collectWatched(entry, found)
}

export function watchedButtons(configuration: DeviceConfiguration): Set<number> {
  const found = new Set<number>()
  collectWatched(configuration.dashboard, found)
  collectWatched(configuration.hardware, found)
  return found
}
