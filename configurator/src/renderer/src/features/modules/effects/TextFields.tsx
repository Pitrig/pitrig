import type { LedEffect } from '@shared/configuration-schema'
import { fontOf } from '@shared/led-matrix-paint'
import { t } from '@shared/ui-text'
import { fieldBounds } from '@shared/validate/ranges'
import { authored } from '@/components/form/authored'
import { NumberField, SelectField, TextField } from '@/components/form/fields'
import { wholeValue } from '../field-values'
import { applyFace, faceLabel, faceNote, TEXT_FACES } from './text-face'

export function TextFields({
  effect,
  update
}: {
  effect: LedEffect
  update: (mutation: (next: LedEffect) => void) => void
}): React.JSX.Element {
  const face = fontOf(effect)
  const note = faceNote(effect)
  return (
    <>
      <TextField
        label={t('modules.effectEditor.text')}
        hint={t('modules.hints.effect.text')}
        value={effect.text ?? ''}
        onChange={(text) =>
          update((next) => {
            if (text) next.text = text
            else delete next.text
          })
        }
      />
      <SelectField
        label={t('modules.effectEditor.face')}
        hint={t('modules.hints.effect.face')}
        value={face}
        options={TEXT_FACES}
        labelOf={faceLabel}
        modified={authored<string>(face, 'regular_4x6')}
        onChange={(chosen) => update((next) => applyFace(next, chosen))}
      />
      {note ? <p className="text-[10px] text-amber-400/80">{note}</p> : null}
      <NumberField
        label={t('modules.effectEditor.scrollStep')}
        suffix="ms"
        hint={t('modules.effectEditor.howLongOneColumnOf')}
        value={effect.speed_ms ?? 1000}
        {...fieldBounds('LedEffect', 'speed_ms')}
        onChange={(value) =>
          update((next) => {
            next.speed_ms = wholeValue('LedEffect', 'speed_ms', value)
          })
        }
      />
    </>
  )
}
