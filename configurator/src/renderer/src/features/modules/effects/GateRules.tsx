import { useState } from 'react'

import {
  LED_CONDITION_MATCH_VALUES,
  MAXIMUM_WIDGET_CONDITIONS,
  type LedCondition,
  type LedConditionMatch,
  type LedEffect,
  type LedGroup
} from '@shared/configuration-schema'
import { waitsForChange } from '@shared/led-rules'
import type { TelemetryCatalogEntry } from '@shared/telemetry-catalog'
import { fieldOfName } from '@shared/telemetry-fields'
import { t } from '@shared/ui-text'
import { authored } from '@/components/form/authored'
import { AddButton, RemoveButton } from '@/components/form/edit-buttons'
import { NumberField, SelectField, SelectInput } from '@/components/form/fields'
import { operatorLabel } from '@/components/form/operator-label'
import { PropertyRow } from '@/components/form/PropertyRow'
import { TelemetryBindingField } from '@/features/configuration/inspector/telemetry-picker/TelemetryBindingField'
import { RuleValueInput } from './effect-rule-row'
import {
  choiceOf,
  choicesFor,
  comparesValue,
  freshRule,
  shownUnit,
  takesMargin,
  withChoice,
  withField,
  type RuleChoice,
  type RulesChange
} from './gate-rules'

const MATCH_LABELS = {
  any: 'modules.gateRules.any',
  all: 'modules.gateRules.all'
} as const satisfies Record<LedConditionMatch, string>

function choiceLabel(choice: RuleChoice, field: TelemetryCatalogEntry | undefined): string {
  const isSwitch = field?.type === 'boolean'
  switch (choice) {
    case 'changed':
      return t('modules.gateRules.changed')
    case 'increased':
      return isSwitch ? t('modules.gateRules.turnedOn') : t('modules.gateRules.increased')
    case 'decreased':
      return isSwitch ? t('modules.gateRules.turnedOff') : t('modules.gateRules.decreased')
    default:
      return operatorLabel(choice)
  }
}

function GateRule({
  rule,
  position,
  removable,
  onChange,
  onRemove
}: {
  rule: LedCondition
  position: number
  removable: boolean
  onChange: (change: (rule: LedCondition) => LedCondition) => void
  onRemove: () => void
}): React.JSX.Element {
  const field = fieldOfName(rule.binding)
  const choice = choiceOf(rule)
  const offered = choicesFor(rule.binding)
  const compares = comparesValue(rule)
  const [compared, keepCompared] = useState<LedCondition>()
  const choose = (option: RuleChoice): void => {
    const waited = waitsForChange(rule)
    const { value, hysteresis } = (waited ? compared : undefined) ?? {}
    const back = compared?.binding === rule.binding && waited ? { value, hysteresis } : {}
    if (!waited) keepCompared(rule)
    onChange((next) => withChoice({ ...next, ...back }, option))
  }
  return (
    <div className="space-y-1 rounded-md border p-2">
      <TelemetryBindingField
        label={t('modules.effectColors.watches')}
        value={rule.binding ?? ''}
        onChange={(binding) => onChange((next) => withField(next, binding))}
      />
      <PropertyRow block label={t('inspector.conditionsEditor.ruleNumber', { number: position + 1 })}>
        <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)_auto] items-center gap-1">
          <div className={compares ? 'min-w-0' : 'col-span-2 min-w-0'}>
            <SelectInput
              value={choice}
              options={offered.includes(choice) ? offered : [choice, ...offered]}
              labelOf={(option) => choiceLabel(option, field)}
              onChange={choose}
            />
          </div>
          {compares ? (
            <RuleValueInput
              value={rule.value}
              field={field}
              onChange={(value) => onChange((next) => ({ ...next, value }))}
            />
          ) : null}
          <RemoveButton
            label={t('inspector.conditionsEditor.removeRuleNumber', { number: position + 1 })}
            disabled={!removable}
            onClick={onRemove}
          />
        </div>
      </PropertyRow>
      {takesMargin(rule) ? (
        <NumberField
          label={t('modules.effectGate.switchOffMargin')}
          hint={t('modules.hints.effect.hysteresis')}
          value={rule.hysteresis ?? 0}
          min={0}
          step="any"
          suffix={shownUnit(field)}
          modified={authored(rule.hysteresis, 0)}
          onChange={(hysteresis) => onChange((next) => ({ ...next, hysteresis }))}
        />
      ) : null}
    </div>
  )
}

export function GateRules({
  owner,
  rules,
  least,
  onChange,
  onMatch
}: {
  owner: LedEffect | LedGroup
  rules: readonly LedCondition[]
  least: number
  onChange: (change: RulesChange, addedHold: boolean) => void
  onMatch: (match: LedConditionMatch) => void
}): React.JSX.Element {
  const { condition_match: match, hold_ms: hold = 0 } = owner
  const [heldBefore, keepHeld] = useState<number>()
  const alter = (change: RulesChange): void => {
    if (!rules.some(waitsForChange)) keepHeld(hold)
    onChange(change, heldBefore === 0)
  }
  return (
    <>
      {rules.length > 1 ? (
        <SelectField
          label={t('modules.gateRules.paintsWhen')}
          value={match ?? 'any'}
          options={LED_CONDITION_MATCH_VALUES}
          labelOf={(option) => t(MATCH_LABELS[option])}
          modified={authored(match, 'any')}
          onChange={onMatch}
        />
      ) : null}
      {rules.map((rule, position) => (
        <GateRule
          key={`${rules.length}:${position}`}
          rule={rule}
          position={position}
          removable={rules.length > least}
          onChange={(change) =>
            alter((list) => list.map((next, at) => (at === position ? change(next) : next)))
          }
          onRemove={() => alter((list) => list.filter((_, at) => at !== position))}
        />
      ))}
      {rules.length < MAXIMUM_WIDGET_CONDITIONS ? (
        <AddButton
          label={t('modules.effectGate.addRule')}
          onClick={() => alter((list) => [...list, freshRule(list.at(-1)?.binding)])}
        />
      ) : null}
    </>
  )
}
