import {
  MAXIMUM_LED_COLOR_RULES,
  type LedColorRule,
  type LedEffect
} from '@shared/configuration-schema'
import { TELEMETRY_CATALOG, type TelemetryCatalogEntry } from '@shared/telemetry-catalog'
import {
  defaultRule,
  MAXIMUM_BLINK_MS,
  MAXIMUM_HOLD_MS,
  MINIMUM_BLINK_MS
} from '@shared/widget-conditions'
import { PropertyRow } from '@/components/form/PropertyRow'
import { TelemetryBindingField } from '@/features/configuration/inspector/telemetry-picker/TelemetryBindingField'
import {
  NumberInput,
  OptionalColorField
} from '@/components/form/fields'
import { AddButton } from '@/components/form/edit-buttons'
import { t } from '@shared/ui-text'
import { Subsection } from '../Subsection'
import { EffectRuleRow } from './effect-rule-row'
import {
  applyWatchedBinding,
  DEFAULT_WATCHED_BINDING,
  releaseWatchedBinding
} from './watched-source'

const DEFAULT_THRESHOLD = 90
const DEFAULT_RULE_COLOR = '#D50000'

type ChangeRule = (mutation: (rule: LedColorRule) => void) => void

function RuleTiming({ rule, change }: { rule: LedColorRule; change: ChangeRule }): React.JSX.Element {
  return (
    <PropertyRow label={t('modules.effectColors.timing')} hint={t('modules.hints.effect.ruleTiming')}>
      <div className="grid grid-cols-2 gap-1">
        <NumberInput
          title={t('modules.effectColors.blinkPeriodInMillisecondsWhile')}
          value={rule.blink_ms ?? 0}
          min={0}
          max={MAXIMUM_BLINK_MS}
          onChange={(value) =>
            change((next) => {
              const period = Math.round(value)
              if (period <= 0) delete next.blink_ms
              else next.blink_ms = Math.min(MAXIMUM_BLINK_MS, Math.max(MINIMUM_BLINK_MS, period))
            })
          }
        />
        <NumberInput
          title={t('modules.effectColors.holdInMillisecondsAfterThis')}
          value={rule.hold_ms ?? 0}
          min={0}
          max={MAXIMUM_HOLD_MS}
          onChange={(value) =>
            change((next) => {
              const hold = Math.round(value)
              if (hold <= 0) delete next.hold_ms
              else next.hold_ms = Math.min(MAXIMUM_HOLD_MS, hold)
            })
          }
        />
      </div>
      <div className="grid grid-cols-2 gap-1 pt-0.5 text-[10px] text-muted-foreground">
        <span>{t('modules.effectColors.blinkMs')}</span>
        <span>{t('modules.effectColors.holdMs')}</span>
      </div>
    </PropertyRow>
  )
}

function ColorRule({
  rule,
  position,
  field,
  change,
  onRemove
}: {
  rule: LedColorRule
  position: number
  field: TelemetryCatalogEntry | undefined
  change: ChangeRule
  onRemove: () => void
}): React.JSX.Element {
  return (
    <div className="space-y-1 rounded-md border p-2">
      <EffectRuleRow
        rule={rule}
        position={position}
        field={field}
        hint={position === 0 ? t('modules.hints.effect.colors') : undefined}
        removeLabel={t('modules.effectColors.removeColourRuleNumber', { number: position + 1 })}
        onChange={(patch) => change((next) => { Object.assign(next, patch) })}
        onRemove={onRemove}
      />
      <OptionalColorField
        label={t('modules.effectEditor.colour')}
        value={rule.color}
        onChange={(color) =>
          change((next) => {
            if (color) next.color = color
            else delete next.color
          })
        }
      />
      <OptionalColorField
        label={t('modules.effectColors.background')}
        value={rule.background_color}
        onChange={(color) =>
          change((next) => {
            if (color) next.background_color = color
            else delete next.background_color
          })
        }
      />
      <RuleTiming rule={rule} change={change} />
    </div>
  )
}

export function EffectColors({
  effect,
  update
}: {
  effect: LedEffect
  update: (mutation: (next: LedEffect) => void) => void
}): React.JSX.Element {
  const rules = effect.color_rules ?? []
  const watched = effect.condition_source?.binding ?? ''
  const field = TELEMETRY_CATALOG.find(({ name }) => name === watched)

  const changeRule = (position: number, mutation: (rule: LedColorRule) => void): void =>
    update((next) => {
      const list = [...(next.color_rules ?? [])]
      const rule = { ...list[position] }
      mutation(rule)
      list[position] = rule
      next.color_rules = list
    })

  return (
    <Subsection title={t('modules.effectColors.colourWhen')}>
      {rules.length > 0 && effect.gate !== 'conditions' ? (
        <TelemetryBindingField
          label={t('modules.effectColors.watches')}
          value={watched}
          onChange={(binding) => update((next) => applyWatchedBinding(next, binding))}
        />
      ) : null}
      {rules.map((rule, position) => (
        <ColorRule
          key={position}
          rule={rule}
          position={position}
          field={field}
          change={(mutation) => changeRule(position, mutation)}
          onRemove={() =>
            update((next) => {
              const list = (next.color_rules ?? []).filter((_, at) => at !== position)
              if (list.length > 0) next.color_rules = list
              else delete next.color_rules
              releaseWatchedBinding(next)
            })
          }
        />
      ))}
      {rules.length < MAXIMUM_LED_COLOR_RULES ? (
        <AddButton
          label={t('modules.effectColors.addColourRule')}
          onClick={() =>
            update((next) => {
              if (!next.condition_source?.binding) {
                applyWatchedBinding(next, DEFAULT_WATCHED_BINDING)
              }
              next.color_rules = [
                ...(next.color_rules ?? []),
                {
                  ...defaultRule(next.condition_source?.binding, DEFAULT_THRESHOLD),
                  color: DEFAULT_RULE_COLOR
                }
              ]
            })
          }
        />
      ) : null}
    </Subsection>
  )
}
