import { useId, useState } from 'react'
import { type RgbColor, WIDGET_ID_CAPACITY } from '@shared/configuration-schema'
import { ColorPicker } from './color/ColorPicker'
import { parseHex } from './color/color-math'
import { PropertyRow, type PropertyMeta } from './PropertyRow'
import { t } from '@shared/ui-text'
import { Select } from '@/components/ui/select'
import { CONTROL } from './control-style'
import { NumberInput } from './number-input'
import { useLiveCommit } from './use-live-commit'

export { CONTROL, NumberInput }

export function Hint({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <p className="rounded-md border p-2 text-muted-foreground">{children}</p>
}

export function TextInput({ id, value, onChange, placeholder, fontFamily }: { id?: string; value: string; onChange: (value: string) => void; placeholder?: string; fontFamily?: string }): React.JSX.Element {
  const [local, change, flush] = useLiveCommit(value, onChange)
  return <input id={id} className={CONTROL} style={fontFamily ? { fontFamily } : undefined} placeholder={placeholder} value={local} onChange={(event) => change(event.target.value)} onBlur={flush} />
}

function SliderInput({ id, value, min, max, step, title, onChange }: { id?: string; value: number; min: number; max: number; step?: number; title?: string; onChange: (value: number) => void }): React.JSX.Element {
  const [local, change, flush] = useLiveCommit(value, onChange)
  return <input id={id} type="range" title={title} className="h-7 min-w-0 flex-1 accent-sky-400" value={Math.min(Math.max(local, min), max)} min={min} max={max} step={step ?? 1} onChange={(event) => change(Number(event.target.value))} onPointerUp={flush} onKeyUp={flush} onBlur={flush} />
}

export function SliderField({ label, value, min, max, softMin, softMax, step, suffix, onChange, ...meta }: PropertyMeta & { label: string; value: number; min: number; max: number; softMin?: number; softMax?: number; step?: number; suffix?: string; onChange: (value: number) => void }): React.JSX.Element {
  return (
    <PropertyRow label={label} {...meta}>
      <div className="flex items-center gap-1.5">
        <SliderInput title={suffix ? t('inspector.fields.labelInSuffix', { label: label, suffix: suffix }) : label} value={value} min={softMin ?? min} max={softMax ?? max} step={step} onChange={onChange} />
        <div className="w-16 flex-none">
          <NumberInput title={suffix ? t('inspector.fields.labelInSuffix', { label: label, suffix: suffix }) : label} value={value} min={min} max={max} step={step} onChange={onChange} />
        </div>
      </div>
    </PropertyRow>
  )
}

export function SelectInput<T extends string>({ id, value, options, disabledOptions, labelOf, onChange }: { id?: string; value: string; options: readonly T[]; disabledOptions?: readonly string[]; labelOf?: (option: T) => string; onChange: (value: T) => void }): React.JSX.Element {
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

export function TextField({ label, value, onChange, placeholder, block, ...meta }: PropertyMeta & { label: string; value: string; onChange: (value: string) => void; placeholder?: string; block?: boolean }): React.JSX.Element {
  const id = useId()
  return (
    <PropertyRow label={label} controlId={id} block={block} {...meta}>
      <TextInput id={id} value={value} onChange={onChange} placeholder={placeholder} />
    </PropertyRow>
  )
}

export function NumberField({ label, value, min, max, step, suffix, allowZero, onChange, ...meta }: PropertyMeta & { label: string; value: number; min?: number; max?: number; step?: number | 'any'; suffix?: string; allowZero?: boolean; onChange: (value: number) => void }): React.JSX.Element {
  const id = useId()
  return (
    <PropertyRow label={label} controlId={id} {...meta}>
      {suffix ? (
        <div className="flex items-center gap-1">
          <NumberInput id={id} value={value} min={min} max={max} step={step} allowZero={allowZero} onChange={onChange} />
          <span className="flex-none text-[10px] text-muted-foreground">{suffix}</span>
        </div>
      ) : (
        <NumberInput id={id} value={value} min={min} max={max} step={step} allowZero={allowZero} onChange={onChange} />
      )}
    </PropertyRow>
  )
}

export function SelectField<T extends string>({ label, value, options, disabledOptions, labelOf, onChange, block, ...meta }: PropertyMeta & { label: string; value: string; options: readonly T[]; disabledOptions?: readonly string[]; labelOf?: (option: T) => string; onChange: (value: T) => void; block?: boolean }): React.JSX.Element {
  const id = useId()
  return (
    <PropertyRow label={label} controlId={id} block={block} {...meta}>
      <SelectInput id={id} value={value} options={options} disabledOptions={disabledOptions} labelOf={labelOf} onChange={onChange} />
    </PropertyRow>
  )
}

export function CheckboxField({ label, checked, onChange, ...meta }: PropertyMeta & { label: string; checked: boolean; onChange: (checked: boolean) => void }): React.JSX.Element {
  const id = useId()
  return (
    <PropertyRow label={label} controlId={id} {...meta}>
      <input id={id} type="checkbox" className="size-3.5 align-middle" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </PropertyRow>
  )
}

function ColorControl({ id, label, value, onChange }: { id?: string; label: string; value: string; onChange: (value: RgbColor) => void }): React.JSX.Element {
  const [local, change, flush] = useLiveCommit(value, (next) => onChange(next as RgbColor))
  const [typed, setTyped] = useState<string>()
  return (
    <div className="flex min-w-0 flex-1 items-center gap-1">
      <ColorPicker value={local} label={label} onChange={(next) => { setTyped(undefined); change(next) }} onClose={flush} />
      <input id={id} className={CONTROL} value={typed ?? local} onChange={(event) => { const raw = event.target.value; setTyped(raw); if (parseHex(raw)) change(raw) }} onBlur={() => { setTyped(undefined); flush() }} />
    </div>
  )
}

export function ColorSwatchInput({ label, value, onChange }: { label: string; value: string; onChange: (value: RgbColor) => void }): React.JSX.Element {
  const [local, change, flush] = useLiveCommit(value, (next) => onChange(next as RgbColor))
  return <ColorPicker value={local} label={label} onChange={change} onClose={flush} />
}

export function ColorField({ label, value, onChange, ...meta }: PropertyMeta & { label: string; value: string; onChange: (value: RgbColor) => void }): React.JSX.Element {
  const id = useId()
  return (
    <PropertyRow label={label} controlId={id} {...meta}>
      <ColorControl id={id} label={label} value={value} onChange={onChange} />
    </PropertyRow>
  )
}

export function OptionalColorField({ label, value, onChange, hint, unsetLabel }: { label: string; value?: string; onChange: (value: RgbColor | undefined) => void; hint?: string; unsetLabel?: string }): React.JSX.Element {
  const id = useId()
  return (
    <PropertyRow
      label={label}
      controlId={value === undefined ? id : undefined}
      hint={hint}
      modified={value !== undefined}
      onReset={() => onChange(undefined)}
    >
      <div className="flex items-center gap-1.5">
        <input id={value === undefined ? id : undefined} type="checkbox" className="size-3.5 flex-none" aria-label={t('inspector.fields.labelSet', { label: label })} checked={value !== undefined} onChange={(event) => onChange(event.target.checked ? '#000000' : undefined)} />
        {value !== undefined ? <ColorControl label={label} value={value} onChange={onChange} /> : <span className="text-muted-foreground">{unsetLabel ?? t('inspector.fields.notSet')}</span>}
      </div>
    </PropertyRow>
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
  const [draft, setDraft] = useState(value)
  const [rejected, setRejected] = useState(false)
  const commit = (): void => {
    if (draft === value) return
    if (!onCommit(draft)) {
      setRejected(true)
      setDraft(value)
    }
  }
  return (
    <PropertyRow label={label} controlId={id} hint={hint}>
      <input
        id={id}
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
    </PropertyRow>
  )
}
