import type { ValueCondition } from '@shared/configuration-schema'
import type { TelemetryCatalogEntry } from '@shared/telemetry-catalog'
import { t } from '@shared/ui-text'
import { ConditionOperatorInput } from '@/components/form/ConditionOperatorInput'
import { RemoveButton } from '@/components/form/edit-buttons'
import { NumberInput, SelectInput } from '@/components/form/fields'
import { PropertyRow } from '@/components/form/PropertyRow'

export function EffectRuleRow({
  rule,
  position,
  field,
  hint,
  removeLabel,
  onChange,
  onRemove
}: {
  rule: ValueCondition
  position: number
  field: TelemetryCatalogEntry | undefined
  hint?: string
  removeLabel: string
  onChange: (patch: ValueCondition) => void
  onRemove: () => void
}): React.JSX.Element {
  return (
    <PropertyRow block label={t('inspector.conditionsEditor.ruleNumber', { number: position + 1 })} hint={hint}>
      <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)_auto] items-center gap-1">
        <ConditionOperatorInput value={rule.op} binding={field?.name} onChange={(op) => onChange({ op })} />
        {field?.type === 'boolean' ? (
          <SelectInput
            value={(rule.value ?? 0) >= 1 ? 'true' : 'false'}
            options={['true', 'false']}
            onChange={(value) => onChange({ value: value === 'true' ? 1 : 0 })}
          />
        ) : (
          <NumberInput
            title={
              field?.unit && field.unit !== 'source'
                ? t('inspector.conditionsEditor.thresholdInUnit', { unit: field.unit })
                : t('inspector.slotPagesEditor.threshold')
            }
            value={rule.value ?? 0}
            step="any"
            onChange={(value) => onChange({ value })}
          />
        )}
        <RemoveButton label={removeLabel} onClick={onRemove} />
      </div>
    </PropertyRow>
  )
}
