import type { LedEffect } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { fieldBounds } from '@shared/validate/ranges'
import { authored } from '@/components/form/authored'
import { CheckboxField, NumberField, SelectField } from '@/components/form/fields'
import { wholeValue } from '../field-values'

type Update = (mutation: (next: LedEffect) => void) => void

function PlayedFrames({ effect, update }: { effect: LedEffect; update: Update }): React.JSX.Element {
  return (
    <>
      <NumberField
        label={t('modules.effectEditor.frameHolds')}
        suffix="ms"
        value={effect.speed_ms ?? 1000}
        {...fieldBounds('LedEffect', 'speed_ms')}
        onChange={(value) =>
          update((next) => {
            next.speed_ms = wholeValue('LedEffect', 'speed_ms', value)
          })
        }
      />
      <CheckboxField
        label={t('modules.effectEditor.blendFrames')}
        hint={t('modules.hints.effect.blend')}
        checked={effect.sprite_blend ?? true}
        modified={authored(effect.sprite_blend, true)}
        onChange={(checked) =>
          update((next) => {
            if (checked) delete next.sprite_blend
            else next.sprite_blend = false
          })
        }
      />
    </>
  )
}

export function PictureFields({
  effect,
  pictures,
  update
}: {
  effect: LedEffect
  pictures: readonly string[]
  update: Update
}): React.JSX.Element {
  return (
    <>
      <SelectField
        label={t('modules.effectEditor.picture')}
        hint={t('modules.hints.effect.sprite')}
        value={effect.sprite ?? ''}
        options={
          effect.sprite && !pictures.includes(effect.sprite)
            ? [effect.sprite, ...pictures]
            : ['', ...pictures]
        }
        onChange={(sprite) =>
          update((next) => {
            if (sprite) next.sprite = sprite
            else delete next.sprite
          })
        }
      />
      {effect.source?.binding ? (
        <CheckboxField
          label={t('modules.effectEditor.framesFollowTheRange')}
          hint={t('modules.hints.effect.scaled')}
          checked={effect.sprite_scaled ?? false}
          modified={authored(effect.sprite_scaled, false)}
          onChange={(checked) =>
            update((next) => {
              if (checked) next.sprite_scaled = true
              else delete next.sprite_scaled
            })
          }
        />
      ) : null}
      <CheckboxField
        label={t('modules.effectEditor.playFrames')}
        hint={t('modules.hints.effect.loop')}
        checked={effect.sprite_loop ?? false}
        modified={authored(effect.sprite_loop, false)}
        onChange={(checked) =>
          update((next) => {
            if (checked) next.sprite_loop = true
            else {
              delete next.sprite_loop
              delete next.sprite_blend
            }
          })
        }
      />
      {effect.sprite_loop ? (
        <PlayedFrames effect={effect} update={update} />
      ) : (
        <NumberField
          label={t('modules.effectEditor.frame')}
          hint={t('modules.effectEditor.whichFrameToHoldStill')}
          value={effect.sprite_frame ?? 0}
          {...fieldBounds('LedEffect', 'sprite_frame')}
          onChange={(value) =>
            update((next) => {
              next.sprite_frame = wholeValue('LedEffect', 'sprite_frame', value)
            })
          }
        />
      )}
    </>
  )
}
