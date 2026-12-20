import { WIDGET_DEFAULTS } from './configuration-schema'
import type { GraphWidgetConfiguration } from './configuration-schema'

export const MINIMUM_GRAPH_PLOT_WIDTH_PX = 2

export function cornerReserve(radius: number, border: number): number {
  return Math.ceil((Math.max(0, radius - border) * 2929) / 10000)
}

export function graphPlotReserve(widget: GraphWidgetConfiguration): number {
  const border = widget.border?.width_px ?? 0
  return Math.ceil((widget.line_width_px ?? WIDGET_DEFAULTS.graph.line_width_px) / 2) + cornerReserve(widget.border?.radius_px ?? 0, border)
}
