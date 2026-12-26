import type { LedEffect } from '@shared/configuration-schema'
import { LED_EFFECT_READS_VALUE } from '@shared/led-render'
import { gateRules } from '@shared/led-rules'
import { fieldOfName } from '@shared/telemetry-fields'
import { telemetryCategory } from '@shared/telemetry-text'
import { t } from '@shared/ui-text'
import { paintsWithoutGame } from '../no-game'

interface Heading {
  key: string
  label: string
  group?: string
}

export interface LayerSection extends Heading {
  indices: readonly number[]
}

function categoryOfBinding(binding: string | undefined): Heading | undefined {
  if (!binding) return undefined
  const entry = fieldOfName(binding)
  return entry ? { key: entry.category, label: telemetryCategory(entry) } : undefined
}

export function groupKey(group: string): string {
  return `group:${group}`
}

function headingOf(effect: LedEffect): Heading {
  const { gate = 'always', group } = effect
  if (group) return { key: groupKey(group), label: group, group }
  if (gate === 'telemetry_idle') {
    return { key: 'telemetry_idle', label: t('modules.layerGroups.whenTelemetryStops') }
  }
  if (paintsWithoutGame(effect)) {
    return { key: 'no_game', label: t('modules.library.groups.idle') }
  }
  const watched = categoryOfBinding(gateRules(effect)[0]?.binding)
  const read = LED_EFFECT_READS_VALUE.has(effect.type ?? 'solid')
    ? categoryOfBinding(effect.source?.binding)
    : undefined
  return watched ?? read ?? { key: 'always', label: t('modules.layerGroups.alwaysOn') }
}

export function sectionsOf(effects: readonly LedEffect[]): LayerSection[] {
  const sections: (Heading & { indices: number[] })[] = []
  for (const [index, effect] of effects.entries()) {
    const heading = headingOf(effect)
    const last = sections.at(-1)
    if (last?.key === heading.key) last.indices.push(index)
    else sections.push({ ...heading, indices: [index] })
  }
  return sections.map((section, at) => {
    const first = sections.findIndex(({ key }) => key === section.key)
    if (section.group && first === at) return section
    return { ...section, key: `${section.key}@${section.indices[0] ?? 0}` }
  })
}
