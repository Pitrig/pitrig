import type { LedEffect } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'

export function shared<T>(
  effects: readonly LedEffect[],
  read: (effect: LedEffect) => T
): T | undefined {
  const first = effects[0]
  if (!first) return undefined
  const value = read(first)
  return effects.every((effect) => read(effect) === value) ? value : undefined
}

export function labelOf(label: string, mixed: boolean): string {
  return mixed ? t('modules.multiEffectEditor.labelMixed', { label }) : label
}
