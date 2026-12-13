import type { LedEffect } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'

export function layerName(effect: LedEffect, index: number): string {
  return effect.id || effect.type || t('common.layerNumber', { number: index + 1 })
}
