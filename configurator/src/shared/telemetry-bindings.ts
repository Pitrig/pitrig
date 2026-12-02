import type {
  ApplicationConfiguration,
  TextSourceConfiguration,
  ValueSourceConfiguration,
  WidgetConfiguration
} from './configuration-schema'
import { allWidgetsOf, arrayOf, isTextWidget, pagesOf } from './configuration-access'
import { TRACK_MAP_BINDINGS } from './track-map-codec'

const DEFAULT_TEXT_BINDING = 'vehicle.speed'
const LAP_TIMER_INPUT = 'session.lap.current_time'
const CONTROL_INPUTS = ['input.buttons', 'input.switch', 'session.time_elapsed']

export function telemetryBindings(
  configuration: ApplicationConfiguration | undefined
): string[] {
  const bindings = new Set<string>()
  const record = (source: ValueSourceConfiguration | undefined): void => {
    if (!source) return
    if (source.binding) bindings.add(source.binding)
    if (arrayOf(source.modifiers).length > 0) bindings.add(LAP_TIMER_INPUT)
    const unit = 'transform' in source ? (source as TextSourceConfiguration).transform?.unit : undefined
    if (unit) bindings.add(unit)
  }
  for (const widget of allWidgetsOf(configuration)) {
    for (const source of widgetSources(widget)) record(source)
    if (isTextWidget(widget) && arrayOf(widget.sources).some((source) => !source?.binding)) {
      bindings.add(DEFAULT_TEXT_BINDING)
    }
    if (widget.type === 'track_map') {
      for (const name of TRACK_MAP_BINDINGS) bindings.add(name)
    }
  }
  for (const device of arrayOf(configuration?.hardware)) {
    for (const effect of arrayOf(device?.effects)) {
      record(effect?.source)
      record(effect?.condition_source)
    }
  }
  const controls = configuration?.dashboard?.controls
  if (controls) {
    for (const name of CONTROL_INPUTS) bindings.add(name)
    for (const rule of arrayOf(controls.rules)) record(rule?.source)
  }
  return [...bindings]
}

export function widgetSources(widget: WidgetConfiguration): ValueSourceConfiguration[] {
  return [
    ...(isTextWidget(widget) ? arrayOf(widget.sources) : []),
    ...('source' in widget && widget.source ? [widget.source] : []),
    ...('sprite_frame_source' in widget && widget.sprite_frame_source
      ? [widget.sprite_frame_source]
      : []),
    ...('traces' in widget
      ? arrayOf(widget.traces).flatMap((trace) => (trace?.source ? [trace.source] : []))
      : []),
    ...(widget.type === 'table' ? arrayOf(widget.rows).filter((row) => row.binding) : []),
    ...(widget.condition_source ? [widget.condition_source] : []),
    ...(widget.title?.source ? [widget.title.source] : []),
    ...(widget.type === 'slot'
      ? pagesOf(widget).flatMap((page) => (page.source ? [page.source] : []))
      : [])
  ]
}
