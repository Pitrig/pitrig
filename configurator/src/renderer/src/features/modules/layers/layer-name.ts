import type { LedEffect } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'

export function layerName(effect: LedEffect, index: number): string {
  if (effect.id) return effect.id
  return effect.type
    ? t(`modules.layerTypes.${effect.type}`)
    : t('common.layerNumber', { number: index + 1 })
}
