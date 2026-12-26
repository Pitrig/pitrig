import { LED_GATE_VALUES, type LedEffect } from '@shared/configuration-schema'
import { fieldBounds } from '@shared/validate/ranges'
import { authored } from '@/components/form/authored'
import { NumberField, OptionalColorField, SelectField } from '@/components/form/fields'
import { t } from '@shared/ui-text'
import { Subsection } from '../Subsection'
import { wholeValue } from '../field-values'
import { applyFade, applyGate, applyHold, applyMatch, changeRules, rulesOf } from './gate-rules'
import { GateRules } from './GateRules'
import { HoldField } from './HoldField'

type Update = (mutation: (next: LedEffect) => void) => void

function comesAndGoes({ gate = 'always', group, fade_ms }: LedEffect): boolean {
  return gate !== 'always' || Boolean(group) || Boolean(fade_ms)
}

export function EffectGate({
  effect,
  update,
  showsThrough
}: {
  effect: LedEffect
  update: Update
  showsThrough?: string
}): React.JSX.Element {
  return (
      <Subsection title={t('modules.effectGate.whenItPaints')}>
        <SelectField
          label={t('modules.effectGate.gate')}
          hint={t('modules.hints.effect.gate')}
          value={effect.gate ?? 'always'}
          options={LED_GATE_VALUES}
          modified={authored(effect.gate, 'always')}
          onChange={(gate) => update((next) => applyGate(next, gate))}
        />
        {effect.gate === 'conditions' ? (
          <GateRules
            owner={effect}
            rules={rulesOf(effect)}
            least={1}
            onChange={(change, addedHold) =>
              update((next) => changeRules(next, change, addedHold))
            }
            onMatch={(match) => update((next) => applyMatch(next, match))}
          />
        ) : null}
        <HoldField
          owner={effect}
          onChange={(value) => update((next) => applyHold(next, value))}
        />
        {comesAndGoes(effect) ? (
          <NumberField
            label={t('modules.effectGate.fade')}
            suffix="ms"
            hint={t('modules.hints.effect.fade')}
            value={effect.fade_ms ?? 0}
            {...fieldBounds('LedEffect', 'fade_ms')}
            modified={authored(effect.fade_ms, 0)}
            onChange={(value) => update((next) => applyFade(next, value))}
          />
        ) : null}
        <NumberField
          label={t('modules.effectGate.blink')}
          suffix="ms"
          hint={t('modules.hints.effect.blink')}
          value={effect.blink_ms ?? 0}
          {...fieldBounds('LedEffect', 'blink_ms')}
          modified={authored(effect.blink_ms, 0)}
          onChange={(blink_ms) =>
            update((next) => { next.blink_ms = wholeValue('LedEffect', 'blink_ms', blink_ms) })
          }
        />
        <OptionalColorField
          label={t('modules.effectGate.coversLayersBelow')}
          unsetLabel={t('modules.effectGate.noTheyShowThrough')}
          hint={t('modules.hints.effect.background')}
          value={effect.background_color}
          onChange={(color) =>
            update((next) => {
              if (color) next.background_color = color
              else delete next.background_color
            })
          }
        />
        {showsThrough ? (
          <div className="flex items-center gap-2 rounded border border-amber-500/30! bg-amber-500/10 p-2 text-[11px] text-amber-200">
            <span className="min-w-0 flex-1">
              {t('modules.effectGate.betweenFlashesNamesShowThrough', { names: showsThrough })}
            </span>
            <button
              type="button"
              className="flex-none rounded border border-amber-500/40! px-1.5 py-0.5 hover:bg-amber-500/20"
              onClick={() => update((next) => { next.background_color = '#000000' })}
            >
              {t('modules.effectGate.coverThem')}
            </button>
          </div>
        ) : null}
      </Subsection>
  )
}
