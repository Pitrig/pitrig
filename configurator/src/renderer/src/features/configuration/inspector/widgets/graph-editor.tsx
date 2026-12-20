import { Trash2 } from 'lucide-react'
import { ConditionsEditor } from '../ConditionsEditor'
import {
  type GraphTraceConfiguration,
  type GraphWidgetConfiguration,
  MAXIMUM_GRAPH_SOURCES,
  type RgbColor,
  WIDGET_DEFAULTS
} from '@shared/configuration-schema'
import { NEW_GRAPH_BINDING, type WidgetSelection, mutateSelectedWidget } from '../../dashboard-editor'
import { authored } from '@/components/form/authored'
import { Group } from '@/components/form/Group'
import { t } from '@shared/ui-text'
import { GROUP_ICONS } from '../icons'
import { PropertyRow } from '@/components/form/PropertyRow'
import { CheckboxField, ColorField, Hint, NumberField, NumberInput } from '@/components/form/fields'
import { SourceRangeFields, SourceRangeSection } from '../section-editors'
import { BoxEditor, TitleEditor } from '../styling-editors'
import { AddButton } from '@/components/form/edit-buttons'
import { fieldBounds } from '@shared/validate/ranges'

const TRACE_COLORS: readonly [RgbColor, ...RgbColor[]] = ['#00C853', '#FFD200']

function GraphTraceEditor({ trace, index, onChange, onRemove }: {
  trace: GraphTraceConfiguration
  index: number
  onChange: (mutation: (next: GraphTraceConfiguration) => void) => void
  onRemove: () => void
}): React.JSX.Element {
  return (
    <div className="space-y-2 rounded-md border p-2">
      <div className="flex items-center justify-between">
        <span className="font-medium">{t('common.traceNumber', { number: index + 2 })}</span>
        <button
          type="button"
          aria-label={t('inspector.gaugeEditors.removeTraceNumber', { number: index + 2 })}
          title={t('inspector.gaugeEditors.removeThisTrace')}
          className="rounded-md border p-1 text-muted-foreground hover:text-foreground"
          onClick={onRemove}
        >
          <Trash2 aria-hidden className="size-3" />
        </button>
      </div>
      <SourceRangeFields widget={trace} update={onChange} />
      <ColorField
        label={t('inspector.gaugeEditors.line')}
        value={trace.line_color ?? '#38BDF8'}
        modified={authored(trace.line_color, '#38BDF8')}
        onReset={() => onChange((next) => { delete next.line_color })}
        onChange={(value) => onChange((next) => { next.line_color = value })}
      />
    </div>
  )
}

export function GraphEditor({ selection, widget }: { selection: WidgetSelection; widget: GraphWidgetConfiguration }): React.JSX.Element {
  const update = (mutation: (next: GraphWidgetConfiguration) => void): void => mutateSelectedWidget(selection, (next) => mutation(next as GraphWidgetConfiguration))
  const points = widget.point_count ?? WIDGET_DEFAULTS.graph.point_count
  const interval = widget.sample_interval_ms ?? WIDGET_DEFAULTS.graph.sample_interval_ms
  const traces = widget.traces ?? []
  return (
    <>
      <SourceRangeSection widget={widget} update={update}>
        <ColorField
          label={t('inspector.gaugeEditors.line')}
          value={widget.line_color ?? '#38BDF8'}
          modified={authored(widget.line_color, '#38BDF8')}
          onReset={() => update((next) => { delete next.line_color })}
          onChange={(value) => update((next) => { next.line_color = value })}
        />
      </SourceRangeSection>
      <Group
        id="Traces"
        title={t('inspector.gaugeEditors.moreTraces')}
        icon={GROUP_ICONS.graph}
        hint={t('inspector.hints.graph.traces')}
        summary={t('inspector.gaugeEditors.lengthOfMaximum', { length: traces.length + 1, maximum: MAXIMUM_GRAPH_SOURCES })}
        defaultOpen={traces.length > 0}
      >
        {traces.map((trace, index) => (
          <GraphTraceEditor
            key={index}
            trace={trace}
            index={index}
            onChange={(mutation) => update((next) => {
              const list = next.traces ?? []
              if (list[index]) mutation(list[index])
            })}
            onRemove={() => update((next) => {
              next.traces = (next.traces ?? []).filter((_, position) => position !== index)
            })}
          />
        ))}
        {traces.length + 1 < MAXIMUM_GRAPH_SOURCES ? (
          <AddButton label={t('inspector.gaugeEditors.addTrace')} onClick={() => update((next) => {
            const list = next.traces ?? []
            next.traces = [...list, { source: { binding: NEW_GRAPH_BINDING }, line_color: TRACE_COLORS[list.length] ?? TRACE_COLORS[0] }]
          })} />
        ) : <Hint>{t('inspector.gaugeEditors.aGraphDrawsAtMost', { mAXIMUM_GRAPH_SOURCES: MAXIMUM_GRAPH_SOURCES })}</Hint>}
      </Group>
      <Group
        id="Plot"
        title={t('inspector.gaugeEditors.plot')}
        icon={GROUP_ICONS.graph}
        summary={t('inspector.gaugeEditors.toFixedS', { toFixed: ((points * interval) / 1000).toFixed(1) })}
      >
        <PropertyRow
          label={t('inspector.gaugeEditors.window')}
          hint={`${t('inspector.hints.graph.points')} ${t('inspector.gaugeEditors.showsTheLastTofixedS', { toFixed: ((points * interval) / 1000).toFixed(1) })}`}
          modified={authored(widget.point_count, 64) || authored(widget.sample_interval_ms, 100)}
          onReset={() => update((next) => {
            delete next.point_count
            delete next.sample_interval_ms
          })}
        >
          <div className="grid grid-cols-2 gap-1">
            <NumberInput
              title={t('inspector.gaugeEditors.howManySamplesEachTrace')}
              value={points}
              {...fieldBounds('graph', 'point_count')}
              onChange={(value) => update((next) => { next.point_count = value })}
            />
            <NumberInput
              title={t('inspector.gaugeEditors.millisecondsBetweenSamples')}
              value={interval}
              {...fieldBounds('graph', 'sample_interval_ms')}
              onChange={(value) => update((next) => { next.sample_interval_ms = value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-1 pt-0.5 text-[10px] text-muted-foreground"><span>{t('inspector.gaugeEditors.points')}</span><span>{t('inspector.gaugeEditors.intervalMs')}</span></div>
        </PropertyRow>
        <NumberField
          label={t('inspector.gaugeEditors.lineWidth')}
          hint={t('inspector.hints.graph.width')}
          suffix="px"
          value={widget.line_width_px ?? WIDGET_DEFAULTS.graph.line_width_px}
          {...fieldBounds('graph', 'line_width_px')}
          modified={authored(widget.line_width_px, 2)}
          onReset={() => update((next) => { delete next.line_width_px })}
          onChange={(value) => update((next) => { next.line_width_px = value })}
        />
        <CheckboxField
          label={t('inspector.gaugeEditors.sweep')}
          hint={t('inspector.hints.graph.sweep')}
          checked={widget.sweep ?? false}
          modified={authored(widget.sweep, false)}
          onReset={() => update((next) => { delete next.sweep })}
          onChange={(checked) => update((next) => { if (checked) next.sweep = true; else delete next.sweep })}
        />
      </Group>
      <TitleEditor widget={widget} update={update} />
      <BoxEditor widget={widget} update={update} />
      <ConditionsEditor widget={widget} update={update} />
    </>
  )
}
