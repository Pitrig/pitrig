import { useId, useState } from 'react'
import { WIDGET_ID_CAPACITY } from '@shared/configuration-schema'
import { PropertyRow, type PropertyMeta } from '@/components/form/PropertyRow'
import { t } from '@shared/ui-text'
import { Select } from '@/components/ui/select'
import { CONTROL } from '@/components/form/control-style'
import { NumberInput } from './number-input'
import { useLiveCommit } from './use-live-commit'

export { CONTROL, NumberInput }

export function Hint({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <p className="rounded-md border p-2 text-muted-foreground">{children}</p>
}

export function TextInput({
  id,
  value,
  onChange,
  placeholder,
  fontFamily
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  fontFamily?: string
}): React.JSX.Element {
  const [local, change, flush] = useLiveCommit(value, onChange)
  return <input
    id={id}
    className={CONTROL}
    style={fontFamily ? { fontFamily } : undefined}
    placeholder={placeholder}
    value={local}
    onChange={(event) => change(event.target.value)}
    onBlur={flush}
  />
}

export function SelectInput<T extends string>({
  id,
  value,
  options,
  disabledOptions,
  labelOf,
  onChange
}: {
  id?: string
  value: string
  options: readonly T[]
  disabledOptions?: readonly string[]
  labelOf?: (option: T) => string
  onChange: (value: T) => void
}): React.JSX.Element {
  return (
    <Select
      id={id}
      className={CONTROL}
      value={value as T}
      options={[
        ...(value === '' ? [{ value: '' as T, label: t('inspector.fields.notSet') }] : []),
        ...options.map((option) => ({ value: option, label: labelOf ? labelOf(option) : option, disabled: disabledOptions?.includes(option) }))
      ]}
      onChange={onChange}
    />
  )
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  block,
  ...meta
}: PropertyMeta & {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  block?: boolean
}): React.JSX.Element {
  const id = useId()
  return (
    <PropertyRow label={label} controlId={id} block={block} {...meta}>
      <TextInput id={id} value={value} onChange={onChange} placeholder={placeholder} />
    </PropertyRow>
  )
}

export function NumberField({
  label,
  value,
  min,
  max,
  step,
  suffix,
  allowZero,
  commitOnEnter,
  onChange,
  ...meta
}: PropertyMeta & {
  label: string
  value: number
  min?: number
  max?: number
  step?: number | 'any'
  suffix?: string
  allowZero?: boolean
  commitOnEnter?: boolean
  onChange: (value: number) => void
}): React.JSX.Element {
  const id = useId()
  const input = (
    <NumberInput
      id={id}
      value={value}
      min={min}
      max={max}
      step={step}
      allowZero={allowZero}
      commitOnEnter={commitOnEnter}
      onChange={onChange}
    />
  )
  return (
    <PropertyRow label={label} controlId={id} {...meta}>
      {suffix ? (
        <div className="flex items-center gap-1">
          {input}
          <span className="flex-none text-[10px] text-muted-foreground">{suffix}</span>
        </div>
      ) : (
        input
      )}
    </PropertyRow>
  )
}

export function SelectField<T extends string>({
  label,
  value,
  options,
  disabledOptions,
  labelOf,
  onChange,
  block,
  ...meta
}: PropertyMeta & {
  label: string
  value: string
  options: readonly T[]
  disabledOptions?: readonly string[]
  labelOf?: (option: T) => string
  onChange: (value: T) => void
  block?: boolean
}): React.JSX.Element {
  const id = useId()
  return (
    <PropertyRow label={label} controlId={id} block={block} {...meta}>
      <SelectInput id={id} value={value} options={options} disabledOptions={disabledOptions} labelOf={labelOf} onChange={onChange} />
    </PropertyRow>
  )
}

export function CheckboxField({
  label,
  checked,
  onChange,
  ...meta
}: PropertyMeta & {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}): React.JSX.Element {
  const id = useId()
  return (
    <PropertyRow label={label} controlId={id} {...meta}>
      <input id={id} type="checkbox" className="size-3.5 align-middle" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </PropertyRow>
  )
}

export function NameInput({
  id,
  value,
  capacity,
  onCommit,
  'aria-label': ariaLabel
}: {
  id?: string
  value: string
  capacity: number
  onCommit: (name: string) => boolean
  'aria-label'?: string
}): React.JSX.Element {
  const [draft, setDraft] = useState(value)
  const [shown, setShown] = useState(value)
  const [rejected, setRejected] = useState(false)
  if (shown !== value) {
    setShown(value)
    setDraft(value)
    setRejected(false)
  }
  const commit = (): void => {
    if (draft === value) return
    if (!onCommit(draft)) {
      setRejected(true)
      setDraft(value)
    }
  }
  return (
    <input
      id={id}
      aria-label={ariaLabel}
      value={draft}
      maxLength={capacity - 1}
      className={`${CONTROL} ${rejected ? 'border-red-500' : ''}`}
      onChange={(event) => {
        setDraft(event.target.value)
        setRejected(false)
      }}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') commit()
      }}
    />
  )
}

export function IdField({
  label,
  value,
  hint,
  capacity = WIDGET_ID_CAPACITY,
  onCommit
}: {
  label: string
  value: string
  hint?: string
  capacity?: number
  onCommit: (name: string) => boolean
}): React.JSX.Element {
  const id = useId()
  return (
    <PropertyRow label={label} controlId={id} hint={hint}>
      <NameInput id={id} value={value} capacity={capacity} onCommit={onCommit} />
    </PropertyRow>
  )
}

export { ColorField, ColorSwatchInput, OptionalColorField } from './color-fields'
export { SliderField } from './slider-field'
