import { PropertyRow, type PropertyMeta } from '@/components/form/PropertyRow'
import { t } from '@shared/ui-text'
import { NumberInput } from './number-input'
import { useLiveCommit } from './use-live-commit'

function SliderInput({
  id,
  value,
  min,
  max,
  step,
  title,
  onChange
}: {
  id?: string
  value: number
  min: number
  max: number
  step?: number
  title?: string
  onChange: (value: number) => void
}): React.JSX.Element {
  const [local, change, flush] = useLiveCommit(value, onChange)
  return <input
    id={id}
    type="range"
    title={title}
    className="h-7 min-w-0 flex-1 accent-sky-400"
    value={Math.min(Math.max(local, min), max)}
    min={min}
    max={max}
    step={step ?? 1}
    onChange={(event) => change(Number(event.target.value))}
    onPointerUp={flush}
    onKeyUp={flush}
    onBlur={flush}
  />
}

export function SliderField({
  label,
  value,
  min,
  max,
  softMin,
  softMax,
  step,
  suffix,
  commitOnEnter,
  onChange,
  ...meta
}: PropertyMeta & {
  label: string
  value: number
  min: number
  max: number
  softMin?: number
  softMax?: number
  step?: number
  suffix?: string
  commitOnEnter?: boolean
  onChange: (value: number) => void
}): React.JSX.Element {
  return (
    <PropertyRow label={label} {...meta}>
      <div className="flex items-center gap-1.5">
        <SliderInput
          title={suffix ? t('inspector.fields.labelInSuffix', { label: label, suffix: suffix }) : label}
          value={value}
          min={softMin ?? min}
          max={softMax ?? max}
          step={step}
          onChange={onChange}
        />
        <div className="w-16 flex-none">
          <NumberInput
            title={suffix ? t('inspector.fields.labelInSuffix', { label: label, suffix: suffix }) : label}
            value={value}
            min={min}
            max={max}
            step={step}
            commitOnEnter={commitOnEnter}
            onChange={onChange}
          />
        </div>
      </div>
    </PropertyRow>
  )
}
