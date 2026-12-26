import { Plus, Trash2 } from 'lucide-react'
import { MAXIMUM_WIDGET_CONDITIONS, type SlotPageConfiguration } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { defaultRule, fitRule } from '@shared/widget-conditions'
import { ConditionOperatorInput } from '@/components/form/ConditionOperatorInput'
import { TelemetryBindingField } from '../telemetry-picker/TelemetryBindingField'
import { authored } from '@/components/form/authored'
import { PropertyRow } from '@/components/form/PropertyRow'
import { CheckboxField, NumberInput } from '@/components/form/fields'
import { startRules } from './slot-page-edits'

type PageChange = (mutation: (next: SlotPageConfiguration) => void) => void

export function SlotPageRules({
  page,
  change
}: {
  page: SlotPageConfiguration
  change: PageChange
}): React.JSX.Element {
  const fresh = defaultRule(page.source?.binding, 0)
  return (
    <>
      {(page.conditions ?? []).map((rule, index) => (
        <PropertyRow
          key={index}
          block
          label={t('inspector.conditionsEditor.ruleNumber', { number: index + 1 })}
          modified={authored(rule.op, fresh.op) || authored(rule.value, fresh.value)}
          onReset={() =>
            change((next) => {
              const rules = next.conditions ?? []
              rules[index] = { ...rules[index], ...fresh }
              next.conditions = rules
            })
          }
        >
          <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)_auto] items-center gap-1">
            <ConditionOperatorInput
              value={rule.op}
              binding={page.source?.binding}
              onChange={(op) =>
                change((next) => {
                  const rules = next.conditions ?? []
                  rules[index] = { ...rules[index], op: op }
                  next.conditions = rules
                })
              }
            />
            <NumberInput
              title={t('inspector.slotPagesEditor.threshold')}
              value={rule.value ?? 0}
              step="any"
              onChange={(value) =>
                change((next) => {
                  const rules = next.conditions ?? []
                  rules[index] = { ...rules[index], value }
                  next.conditions = rules
                })
              }
            />
            <button
              type="button"
              aria-label={t('inspector.conditionsEditor.removeRuleNumber', { number: index + 1 })}
              title={t('inspector.conditionsEditor.removeThisRule')}
              className="flex-none rounded-md border p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-40"
              disabled={(page.conditions ?? []).length <= 1}
              onClick={() =>
                change((next) => {
                  const rules = (next.conditions ?? []).filter((_, at) => at !== index)
                  if (rules.length > 0) next.conditions = rules
                })
              }
            >
              <Trash2 aria-hidden className="size-3" />
            </button>
          </div>
        </PropertyRow>
      ))}
      {(page.conditions ?? []).length < MAXIMUM_WIDGET_CONDITIONS ? (
        <button
          type="button"
          className="flex h-7 w-full items-center justify-center gap-1 rounded-md border hover:bg-muted"
          onClick={() =>
            change((next) => {
              next.conditions = [
                ...(next.conditions ?? []),
                defaultRule(next.source?.binding, 1)
              ]
            })
          }
        >
          <Plus aria-hidden className="size-3" />
          {t('inspector.slotPagesEditor.addActivationRule')}</button>
      ) : null}
    </>
  )
}

export function LoopWhileFields({
  page,
  change
}: {
  page: SlotPageConfiguration
  change: PageChange
}): React.JSX.Element {
  return (
    <>
      <CheckboxField
        label={t('inspector.slotPagesEditor.loopWhile')}
        hint={t('inspector.hints.slot.loopWhile')}
        checked={page.loop_while === true}
        modified={authored(page.loop_while, false)}
        onReset={() =>
          change((next) => {
            delete next.loop_while
            delete next.source
            delete next.conditions
          })
        }
        onChange={(checked) =>
          change((next) => {
            if (!checked) {
              delete next.loop_while
              delete next.source
              delete next.conditions
              return
            }
            next.loop_while = true
            startRules(next)
          })
        }
      />
      {page.loop_while ? (
        <>
          <SlotSourceField page={page} change={change} />
          <SlotPageRules page={page} change={change} />
        </>
      ) : null}
    </>
  )
}

export function SlotSourceField({
  page,
  change
}: {
  page: SlotPageConfiguration
  change: PageChange
}): React.JSX.Element {
  return (
    <TelemetryBindingField
      label={t('inspector.conditionsEditor.watch')}
      value={page.source?.binding ?? ''}
      onReset={() => change((next) => { delete next.source })}
      onChange={(binding) =>
        change((next) => {
          if (!binding) {
            delete next.source
            return
          }
          next.source = { ...next.source, binding }
          if (next.conditions) next.conditions = next.conditions.map((rule) => fitRule(rule, binding))
        })
      }
    />
  )
}
