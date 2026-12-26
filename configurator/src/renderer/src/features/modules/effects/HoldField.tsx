import type { LedEffect, LedGroup } from '@shared/configuration-schema'
import { waitsForChange } from '@shared/led-rules'
import { t } from '@shared/ui-text'
import { fieldBounds } from '@shared/validate/ranges'
import { authored } from '@/components/form/authored'
import { NumberField } from '@/components/form/fields'

export function HoldField({
  owner,
  onChange
}: {
  owner: LedEffect | LedGroup
  onChange: (value: number) => void
}): React.JSX.Element {
  const shows = (owner.conditions ?? []).some(waitsForChange)
  const bounds = fieldBounds('LedEffect', 'hold_ms')
  return (
    <NumberField
      label={shows ? t('modules.effectGate.showTime') : t('modules.effectGate.hold')}
      suffix="ms"
      hint={shows ? t('modules.hints.effect.showTime') : t('modules.hints.effect.hold')}
      value={owner.hold_ms ?? 0}
      {...bounds}
      min={shows ? 1 : bounds.min}
      modified={authored(owner.hold_ms, 0)}
      onChange={onChange}
    />
  )
}
