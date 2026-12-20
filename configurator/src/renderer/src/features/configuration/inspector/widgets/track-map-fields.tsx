import { type TrackMapWidgetConfiguration } from '@shared/configuration-schema'
import { authored } from '@/components/form/authored'
import { ColorField, NumberField, OptionalColorField } from '@/components/form/fields'
import { fieldBounds } from '@shared/validate/ranges'

export type Widget = TrackMapWidgetConfiguration
export type Update = (mutation: (next: Widget) => void) => void
type ColorKey = 'line_color' | 'car_color' | 'player_color'
type SizeKey = 'line_width_px' | 'car_size_px' | 'player_size_px'
type OptionalColorKey =
  | 'sector_mark_color'
  | 'pit_lane_color'
  | 'finish_line_color'
  | 'player_border_color'
  | 'ahead_color'
  | 'behind_color'
  | 'lapping_color'
  | 'lapped_color'
  | 'pit_car_color'
  | 'class_1_color'
  | 'class_2_color'
  | 'class_3_color'
  | 'class_4_color'

interface FieldProps<K> {
  widget: Widget
  field: K
  label: string
  hint: string
  update: Update
}

export function RequiredColor({ widget, field, label, hint, fallback, update }: FieldProps<ColorKey> & { fallback: string }): React.JSX.Element {
  return <ColorField
    label={label}
    hint={hint}
    value={widget[field] ?? fallback}
    modified={authored(widget[field], fallback)}
    onReset={() => update((next) => { delete next[field] })}
    onChange={(value) => update((next) => { next[field] = value })}
  />
}

export function OptionalColor({ widget, field, label, hint, update }: FieldProps<OptionalColorKey>): React.JSX.Element {
  return <OptionalColorField
    label={label}
    hint={hint}
    value={widget[field]}
    onChange={(value) => update((next) => { if (value === undefined) delete next[field]; else next[field] = value })}
  />
}

export function Size({ widget, field, label, hint, fallback, update }: FieldProps<SizeKey> & { fallback: number }): React.JSX.Element {
  return <NumberField
    label={label}
    hint={hint}
    suffix="px"
    value={widget[field] ?? fallback}
    {...fieldBounds('track_map', field)}
    modified={authored(widget[field], fallback)}
    onReset={() => update((next) => { delete next[field] })}
    onChange={(value) => update((next) => { next[field] = value })}
  />
}
