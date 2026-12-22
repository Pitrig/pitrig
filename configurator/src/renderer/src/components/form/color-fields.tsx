import { useId, useState } from 'react'
import { chosenColor } from '@shared/color-alpha'
import { type RgbColor } from '@shared/configuration-schema'
import { ColorPicker } from './color/ColorPicker'
import { parseHex } from './color/color-math'
import { PropertyRow, type PropertyMeta } from '@/components/form/PropertyRow'
import { t } from '@shared/ui-text'
import { CONTROL } from '@/components/form/control-style'
import { useLiveCommit } from './use-live-commit'

function ColorControl({ id, label, value, unsetIsClear, onChange }: { id?: string; label: string; value: string; unsetIsClear?: boolean; onChange: (value: RgbColor) => void }): React.JSX.Element {
  const [local, change, flush] = useLiveCommit(value, (next) => onChange(unsetIsClear ? (next as RgbColor) : chosenColor(next as RgbColor)))
  const [typed, setTyped] = useState<string>()
  return (
    <div className="flex min-w-0 flex-1 items-center gap-1">
      <ColorPicker value={local} label={label} onChange={(next) => { setTyped(undefined); change(next) }} onClose={flush} />
      <input
        id={id}
        className={CONTROL}
        value={typed ?? local}
        onChange={(event) => { const raw = event.target.value; setTyped(raw); if (parseHex(raw)) change(raw) }}
        onBlur={() => { setTyped(undefined); flush() }}
      />
    </div>
  )
}

export function ColorSwatchInput({ label, value, onChange }: { label: string; value: string; onChange: (value: RgbColor) => void }): React.JSX.Element {
  const [local, change, flush] = useLiveCommit(value, (next) => onChange(chosenColor(next as RgbColor)))
  return <ColorPicker value={local} label={label} onChange={change} onClose={flush} />
}

export function ColorField({
  label,
  value,
  onChange,
  ...meta
}: PropertyMeta & {
  label: string
  value: string
  onChange: (value: RgbColor) => void
}): React.JSX.Element {
  const id = useId()
  return (
    <PropertyRow label={label} controlId={id} {...meta}>
      <ColorControl id={id} label={label} value={value} onChange={onChange} />
    </PropertyRow>
  )
}

export function OptionalColorField({
  label,
  value,
  onChange,
  hint,
  unsetLabel,
  unsetIsClear
}: {
  label: string
  value?: string
  onChange: (value: RgbColor | undefined) => void
  hint?: string
  unsetLabel?: string
  unsetIsClear?: boolean
}): React.JSX.Element {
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
        <input
          id={value === undefined ? id : undefined}
          type="checkbox"
          className="size-3.5 flex-none"
          aria-label={t('inspector.fields.labelSet', { label: label })}
          checked={value !== undefined}
          onChange={(event) => onChange(event.target.checked ? '#000000' : undefined)}
        />
        {value !== undefined ? <ColorControl label={label} value={value} unsetIsClear={unsetIsClear} onChange={onChange} /> : <span className="text-muted-foreground">{unsetLabel ?? t('inspector.fields.notSet')}</span>}
      </div>
    </PropertyRow>
  )
}
