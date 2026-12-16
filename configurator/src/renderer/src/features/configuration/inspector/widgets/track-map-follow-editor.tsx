import { TRACK_MAP_VIEW_VALUES, type TrackMapView, type TrackMapWidgetConfiguration } from '@shared/configuration-schema'
import { fieldBounds } from '@shared/validate/ranges'
import { t } from '@shared/ui-text'
import { Select } from '@/components/ui/select'
import { TRACK_MAP_DEFAULTS } from '../../preview/track-map/track-map-look'
import { useDashboardEditorStore } from '../../editor/store'
import { authored } from '@/components/form/authored'
import { CONTROL, NumberField, OptionalColorField } from '@/components/form/fields'
import { FontEditor } from '../font-fields'
import { Group } from '@/components/form/Group'
import { GROUP_ICONS } from '../icons'
import { PropertyRow } from '@/components/form/PropertyRow'
import { TelemetryBindingField } from '../telemetry-picker/TelemetryBindingField'

type Widget = TrackMapWidgetConfiguration
type Update = (mutation: (next: Widget) => void) => void
type NumberKey = 'follow_zoom_percent' | 'zoom_out_from' | 'zoom_out_to' | 'zoom_out_percent'

const VIEW_LABELS = {
  whole: 'inspector.trackMapEditor.viewWhole',
  follow: 'inspector.trackMapEditor.viewFollow'
} as const satisfies Record<TrackMapView, string>

const NUMBER_DEFAULTS = {
  follow_zoom_percent: TRACK_MAP_DEFAULTS.followZoomPercent,
  zoom_out_from: TRACK_MAP_DEFAULTS.zoomOutFrom,
  zoom_out_to: TRACK_MAP_DEFAULTS.zoomOutTo,
  zoom_out_percent: TRACK_MAP_DEFAULTS.zoomOutPercent
} as const satisfies Record<NumberKey, number>

function FollowNumber({
  widget,
  field,
  label,
  hint,
  suffix,
  update
}: {
  widget: Widget
  field: NumberKey
  label: string
  hint: string
  suffix?: string
  update: Update
}): React.JSX.Element {
  const fallback = NUMBER_DEFAULTS[field]
  return <NumberField
    label={label}
    hint={hint}
    suffix={suffix}
    value={widget[field] ?? fallback}
    {...fieldBounds('track_map', field)}
    modified={authored(widget[field], fallback)}
    onReset={() => update((next) => { delete next[field] })}
    onChange={(value) => update((next) => { next[field] = value })}
  />
}

export function FollowGroup({ widget, update }: { widget: Widget; update: Update }): React.JSX.Element {
  const view = widget.view ?? 'whole'
  const binding = widget.source?.binding ?? ''
  return (
    <Group
      id="Follow"
      title={t('inspector.trackMapEditor.view')}
      icon={GROUP_ICONS.rotation}
      hint={t('inspector.hints.trackMap.view')}
      summary={t(VIEW_LABELS[view])}
      defaultOpen={view === 'follow'}
    >
      <PropertyRow
        label={t('inspector.trackMapEditor.view')}
        hint={t('inspector.hints.trackMap.view')}
        modified={view !== 'whole'}
        onReset={() => update((next) => { delete next.view })}
      >
        <Select
          className={CONTROL}
          value={view}
          options={TRACK_MAP_VIEW_VALUES.map((value) => ({ value, label: t(VIEW_LABELS[value]) }))}
          onChange={(value) => update((next) => { if (value === 'whole') delete next.view; else next.view = value })}
        />
      </PropertyRow>
      {view === 'follow' ? (
        <>
          <FollowNumber
            widget={widget}
            field="follow_zoom_percent"
            label={t('inspector.trackMapEditor.zoom')}
            hint={t('inspector.hints.trackMap.zoom')}
            suffix="%"
            update={update}
          />
          <TelemetryBindingField
            label={t('inspector.trackMapEditor.speed')}
            hint={t('inspector.hints.trackMap.speed')}
            value={binding}
            onReset={() => update((next) => { delete next.source })}
            onChange={(value) => update((next) => { if (value === '') delete next.source; else next.source = { ...next.source, binding: value } })}
          />
          {binding === '' ? null : (
            <>
              <FollowNumber
                widget={widget}
                field="zoom_out_percent"
                label={t('inspector.trackMapEditor.zoomOut')}
                hint={t('inspector.hints.trackMap.zoomOut')}
                suffix="%"
                update={update}
              />
              <FollowNumber
                widget={widget}
                field="zoom_out_from"
                label={t('inspector.trackMapEditor.zoomOutFrom')}
                hint={t('inspector.hints.trackMap.zoomOutFrom')}
                update={update}
              />
              <FollowNumber
                widget={widget}
                field="zoom_out_to"
                label={t('inspector.trackMapEditor.zoomOutTo')}
                hint={t('inspector.hints.trackMap.zoomOutTo')}
                update={update}
              />
            </>
          )}
        </>
      ) : null}
    </Group>
  )
}

const FALLBACK_FAMILY = 'roboto'

export function PositionsGroup({ widget, update }: { widget: Widget; update: Update }): React.JSX.Element {
  const defaultFamily = useDashboardEditorStore((state) => state.defaultFontFamily)
  const family = widget.title?.font?.family ?? defaultFamily ?? FALLBACK_FAMILY
  const shown = widget.position_color !== undefined
  return (
    <Group
      id="Positions"
      title={t('inspector.trackMapEditor.positions')}
      icon={GROUP_ICONS.cars}
      hint={t('inspector.hints.trackMap.positions')}
      summary={shown ? undefined : t('common.none')}
      defaultOpen={shown}
    >
      <OptionalColorField
        label={t('inspector.trackMapEditor.positionColor')}
        hint={t('inspector.hints.trackMap.positionColor')}
        value={widget.position_color}
        onChange={(value) => update((next) => { if (value === undefined) { delete next.position_color; delete next.position_font } else { next.position_color = value; next.position_font ??= { family, size_px: TRACK_MAP_DEFAULTS.positionSizePx } } })}
      />
      {shown ? (
        <>
          <OptionalColorField
            label={t('inspector.trackMapEditor.playerPositionColor')}
            hint={t('inspector.hints.trackMap.playerPositionColor')}
            value={widget.player_position_color}
            onChange={(value) => update((next) => { if (value === undefined) delete next.player_position_color; else next.player_position_color = value })}
          />
          <FontEditor
            font={widget.position_font}
            defaultSizePx={TRACK_MAP_DEFAULTS.positionSizePx}
            hint={t('inspector.hints.trackMap.positionFont')}
            onChange={(font) => update((next) => { next.position_font = font })}
          />
        </>
      ) : null}
    </Group>
  )
}
