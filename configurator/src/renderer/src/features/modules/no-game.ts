import type { LedCondition, LedEffect } from '@shared/configuration-schema'
import { gateRules } from '@shared/led-rules'

export const GAME_RUNNING = 'session.game_running'

export function whenNoGame(): LedEffect {
  return {
    gate: 'conditions',
    condition_source: { binding: GAME_RUNNING },
    conditions: [{ op: 'equal', value: 0 }, { op: 'unavailable' }]
  }
}

function needsNoGame({ binding, op, value = 0 }: LedCondition): boolean {
  return binding === GAME_RUNNING && (op === 'unavailable' || (op === 'equal' && value === 0))
}

export function paintsWithoutGame(effect: LedEffect): boolean {
  const rules = gateRules(effect)
  return effect.gate === 'telemetry_idle' || (rules.length > 0 && rules.every(needsNoGame))
}
