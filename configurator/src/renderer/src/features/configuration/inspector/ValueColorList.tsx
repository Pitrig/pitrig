import type { RgbColor } from '@shared/configuration-schema'
import { PropertyRow } from '@/components/form/PropertyRow'
import { ColorSwatchInput, Hint, NumberInput } from '@/components/form/fields'
import { AddButton, RemoveButton } from '@/components/form/edit-buttons'
import { t } from '@shared/ui-text'

export interface ValueColorEntry {
  value: number
  color: RgbColor
}

export type ValueColorKind = 'step' | 'stop'

export function ValueColorList({
  kind,
  valueTitle,
  entries,
  capacity,
  capacityNote,
  defaultColor,
  seedValue,
  onChange
}: {
  kind: ValueColorKind
  valueTitle: string
  entries: readonly ValueColorEntry[]
  capacity: number
  capacityNote: string
  defaultColor: RgbColor
  seedValue: (entries: readonly ValueColorEntry[]) => number
  onChange: (entries: readonly ValueColorEntry[]) => void
}): React.JSX.Element {
  return (
    <>
      {entries.map((entry, position) => (
        <PropertyRow key={position} label={t(`inspector.valueColorList.${kind}.entry`, { position: position + 1 })}>
          <div className="flex items-center gap-1">
            <NumberInput
              title={valueTitle}
              value={entry.value}
              step="any"
              onChange={(value) =>
                onChange(entries.map((at, here) => (here === position ? { ...at, value } : at)))
              }
            />
            <ColorSwatchInput
              label={t(`inspector.valueColorList.${kind}.colour`, { position: position + 1 })}
              value={entry.color}
              onChange={(color) =>
                onChange(entries.map((at, here) => (here === position ? { ...at, color } : at)))
              }
            />
            <RemoveButton
              label={t(`inspector.valueColorList.${kind}.remove`, { position: position + 1 })}
              onClick={() => onChange(entries.filter((_, here) => here !== position))}
            />
          </div>
        </PropertyRow>
      ))}
      {entries.length < capacity ? (
        <AddButton
          label={t(`inspector.valueColorList.${kind}.add`)}
          onClick={() => onChange([...entries, { value: seedValue(entries), color: defaultColor }])}
        />
      ) : (
        <Hint>{capacityNote}</Hint>
      )}
    </>
  )
}
