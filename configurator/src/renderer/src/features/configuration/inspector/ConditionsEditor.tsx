import { Plus, Trash2 } from 'lucide-react'
import type { FramedWidgetConfiguration } from '@shared/configuration-access'
import { MAXIMUM_WIDGET_CONDITIONS, type WidgetCondition } from '@shared/configuration-schema'
import { TELEMETRY_CATALOG, type TelemetryCatalogEntry } from '@shared/telemetry-catalog'
import { BOOLEAN_OPERATORS, MAXIMUM_BLINK_MS, MAXIMUM_HOLD_MS, MINIMUM_BLINK_MS } from '@shared/widget-conditions'
import { TelemetryBindingField } from './telemetry-picker/TelemetryBindingField'
import { ConditionOperatorInput } from '@/components/form/ConditionOperatorInput'
import { authored } from '@/components/form/authored'
import { Group } from '@/components/form/Group'
import { t } from '@shared/ui-text'
import { GROUP_ICONS } from './icons'
import { PropertyRow } from '@/components/form/PropertyRow'
import { CheckboxField, NumberInput, OptionalColorField, SelectField, SelectInput } from '@/components/form/fields'
import { ColorRampEditor } from './color-ramp-editor'

type Update = (mutation: (next: FramedWidgetConfiguration) => void) => void
type ChangeRule = (mutation: (rule: WidgetCondition) => void) => void

function shownUnit(field: TelemetryCatalogEntry | undefined): string | undefined {
  return field?.unit && field.unit !== 'source' ? field.unit : undefined
}

function WatchedField({ watched, update }: {
  watched: string
  update: Update
}): React.JSX.Element {
  return (
    <TelemetryBindingField label={t('inspector.conditionsEditor.watch')} value={watched} onReset={() => update((next) => {
      delete next.condition_source
      delete next.conditions
    })} onChange={(value) => update((next) => {
      if (!value) {
        delete next.condition_source
        return
      }
      next.condition_source = { ...next.condition_source, binding: value }
      const selected = TELEMETRY_CATALOG.find(({ name }) => name === value)
      if (selected?.type !== 'boolean') return
      for (const rule of next.conditions ?? []) {
        if (!BOOLEAN_OPERATORS.includes(rule.op ?? 'at_or_above')) rule.op = 'equal'
        rule.value = (rule.value ?? 0) >= 1 ? 1 : 0
      }
    })} />
  )
}

function WatchedModifier({ widget, update }: {
  widget: FramedWidgetConfiguration
  update: Update
}): React.JSX.Element {
  return (
    <SelectField
      label={t('inspector.conditionsEditor.modifier')}
      hint={t('inspector.hints.data.modifier')}
      value={
        widget.condition_source?.modifiers?.some(({ type }) => type === 'lap_timer')
          ? 'lap_timer'
          : 'none'
      }
      options={['none', 'lap_timer']}
      modified={widget.condition_source?.modifiers !== undefined}
      onReset={() => update((next) => {
        if (next.condition_source) delete next.condition_source.modifiers
      })}
      onChange={(value) =>
        update((next) => {
          if (value === 'lap_timer') {
            next.condition_source = {
              binding: 'session.lap.current_time',
              modifiers: [{ type: 'lap_timer' }]
            }
          } else if (next.condition_source) {
            delete next.condition_source.modifiers
          }
        })
      }
    />
  )
}

function RuleComparison({ rule, field, change }: {
  rule: WidgetCondition
  field: TelemetryCatalogEntry | undefined
  change: ChangeRule
}): React.JSX.Element {
  const unit = shownUnit(field)
  return (
    <PropertyRow
      block
      label={t('inspector.conditionsEditor.when')}
      hint={t('inspector.hints.conditions.rule')}
      modified={authored(rule.op, 'at_or_above') || authored(rule.value, 0)}
      onReset={() => change((next) => {
        delete next.op
        delete next.value
      })}
    >
      <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-1.5">
        <ConditionOperatorInput value={rule.op} binding={field?.name} onChange={(value) => change((next) => { next.op = value })} />
        {field?.type === 'boolean' ? (
          <SelectInput
            value={(rule.value ?? 0) >= 1 ? 'true' : 'false'}
            options={['true', 'false']}
            onChange={(value) => change((next) => { next.value = value === 'true' ? 1 : 0 })}
          />
        ) : (
          <NumberInput
            title={unit ? t('inspector.conditionsEditor.thresholdInUnit', { unit }) : t('inspector.slotPagesEditor.threshold')}
            value={rule.value ?? 0}
            step="any"
            onChange={(value) => change((next) => { next.value = value })}
          />
        )}
      </div>
    </PropertyRow>
  )
}

function RuleTiming({ rule, change }: {
  rule: WidgetCondition
  change: ChangeRule
}): React.JSX.Element {
  return (
    <PropertyRow
      label={t('modules.effectColors.timing')}
      hint={t('inspector.conditionsEditor.blinkHold', { blink: t('inspector.hints.conditions.blink'), hold: t('inspector.hints.conditions.hold') })}
      modified={authored(rule.blink_ms, 0) || authored(rule.hold_ms, 0)}
      onReset={() => change((next) => {
        delete next.blink_ms
        delete next.hold_ms
      })}
    >
      <div className="grid grid-cols-2 gap-1">
        <NumberInput
          title={t('inspector.conditionsEditor.blinkPeriodInMilliseconds0')}
          value={rule.blink_ms ?? 0}
          min={0}
          max={MAXIMUM_BLINK_MS}
          onChange={(value) => change((next) => {
          const period = Math.round(value)
          if (period <= 0) delete next.blink_ms
          else next.blink_ms = Math.min(MAXIMUM_BLINK_MS, Math.max(MINIMUM_BLINK_MS, period))
        })}
        />
        <NumberInput
          title={t('inspector.conditionsEditor.holdInMillisecondsAfterThe')}
          value={rule.hold_ms ?? 0}
          min={0}
          max={MAXIMUM_HOLD_MS}
          onChange={(value) => change((next) => {
          const hold = Math.round(value)
          if (hold <= 0) delete next.hold_ms
          else next.hold_ms = Math.min(MAXIMUM_HOLD_MS, hold)
        })}
        />
      </div>
      <div className="grid grid-cols-2 gap-1 pt-0.5 text-[10px] text-muted-foreground"><span>{t('modules.effectColors.blinkMs')}</span><span>{t('modules.effectColors.holdMs')}</span></div>
    </PropertyRow>
  )
}

function RuleCard({ rule, index, field, titled, change, onRemove }: {
  rule: WidgetCondition
  index: number
  field: TelemetryCatalogEntry | undefined
  titled: boolean
  change: ChangeRule
  onRemove: () => void
}): React.JSX.Element {
  return (
    <div className="space-y-2 rounded-md border p-2">
      <div className="flex items-center justify-between">
        <span className="font-medium">{t('inspector.conditionsEditor.ruleNumber', { number: index + 1 })}</span>
        <button
          type="button"
          aria-label={t('inspector.conditionsEditor.removeRuleNumber', { number: index + 1 })}
          title={t('inspector.conditionsEditor.removeThisRule')}
          className="rounded-md border p-1 text-muted-foreground hover:text-foreground"
          onClick={onRemove}
        >
          <Trash2 aria-hidden className="size-3" />
        </button>
      </div>
      <RuleComparison rule={rule} field={field} change={change} />
      <OptionalColorField
        label={t('inspector.conditionsEditor.value')}
        value={rule.color}
        onChange={(value) => change((next) => { if (value) next.color = value; else delete next.color })}
      />
      <OptionalColorField
        label={t('modules.effectColors.background')}
        value={rule.background_color}
        onChange={(value) => change((next) => { if (value) next.background_color = value; else delete next.background_color })}
      />
      <OptionalColorField
        label={t('inspector.conditionsEditor.border')}
        value={rule.border_color}
        onChange={(value) => change((next) => { if (value) next.border_color = value; else delete next.border_color })}
      />
      {titled ? <OptionalColorField label={t('inspector.conditionsEditor.title')} value={rule.title_color} onChange={(value) => change((next) => { if (value) next.title_color = value; else delete next.title_color })} /> : null}
      <CheckboxField
        label={t('inspector.conditionsEditor.hide')}
        checked={rule.hidden ?? false}
        modified={authored(rule.hidden, false)}
        onReset={() => change((next) => { delete next.hidden })}
        onChange={(checked) => change((next) => { if (checked) next.hidden = true; else delete next.hidden })}
      />
      <RuleTiming rule={rule} change={change} />
    </div>
  )
}

export function ConditionsEditor({ widget, update }: {
  widget: FramedWidgetConfiguration
  update: Update
}): React.JSX.Element {
  const watched = widget.condition_source?.binding ?? ''
  const field = TELEMETRY_CATALOG.find(({ name }) => name === watched)
  const boolean = field?.type === 'boolean'
  const rules = widget.conditions ?? []
  const styled = Boolean(watched) || rules.length > 0 || (widget.color_ramp?.stops?.length ?? 0) > 0
  const changeRule = (index: number, mutation: (rule: WidgetCondition) => void): void => update((next) => {
    const list = next.conditions ?? []
    if (list[index]) mutation(list[index])
  })
  return (
    <Group
      id="Conditions"
      title={t('inspector.conditionsEditor.conditions')}
      icon={GROUP_ICONS.conditions}
      hint={t('inspector.hints.conditions.source')}
      summary={watched ? t('inspector.conditionsEditor.lengthRuleS', { length: rules.length }) : t('common.none')}
      defaultOpen={Boolean(watched)}
    >
      <WatchedField watched={watched} update={update} />
      {watched ? <WatchedModifier widget={widget} update={update} /> : null}
      {styled ? (
        <>
          <ColorRampEditor widget={widget} update={update} unit={shownUnit(field)} />
          {rules.map((rule, index) => (
            <RuleCard
              key={index}
              rule={rule}
              index={index}
              field={field}
              titled={Boolean(widget.title?.text)}
              change={(mutation) => changeRule(index, mutation)}
              onRemove={() => update((next) => {
                next.conditions = (next.conditions ?? []).filter((_, position) => position !== index)
                if (next.conditions.length === 0) delete next.conditions
              })}
            />
          ))}
          {rules.length < MAXIMUM_WIDGET_CONDITIONS ? (
            <button
              type="button"
              className="flex h-7 w-full items-center justify-center gap-1 rounded-md border text-foreground hover:bg-muted"
              onClick={() => update((next) => {
              next.conditions = [...(next.conditions ?? []), boolean ? { op: 'equal', value: 1 } : { op: 'at_or_above', value: 0 }]
            })}
            >
              <Plus aria-hidden className="size-3" />
              {t('modules.effectGate.addRule')}</button>
          ) : null}
        </>
      ) : null}
    </Group>
  )
}
