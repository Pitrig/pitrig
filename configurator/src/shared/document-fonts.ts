import { allWidgetsOf } from './configuration-access'
import type {
  ApplicationConfiguration,
  FontSpec,
  WidgetConfiguration
} from './configuration-schema'

function widgetFonts(widget: WidgetConfiguration): (FontSpec | undefined)[] {
  const caption = widget.title?.text ? [widget.title.font] : []
  switch (widget.type) {
    case 'text':
      return [...caption, widget.value?.font]
    case 'shape':
    case 'bar':
    case 'arc':
    case 'indicator':
    case 'graph':
    case 'image':
      return caption
    case 'track_map':
      return widget.position_color !== undefined ? [...caption, widget.position_font] : caption
    case 'table':
      return [...caption, ...(widget.columns ?? []).map((column) => column.font)]
    case 'slot':
      return []
    default: {
      const exhaustive: never = widget
      return [exhaustive]
    }
  }
}

export function primaryFonts(
  configuration: ApplicationConfiguration | undefined
): (FontSpec | undefined)[] {
  return allWidgetsOf(configuration).flatMap(widgetFonts)
}

function withFallback(font: FontSpec | undefined): (FontSpec | undefined)[] {
  return font?.fallback ? [font, { family: font.fallback, size_px: font.size_px }] : [font]
}

export function fontsOfWidget(widget: WidgetConfiguration): (FontSpec | undefined)[] {
  return widgetFonts(widget).flatMap(withFallback)
}

export function documentFonts(
  configuration: ApplicationConfiguration | undefined
): (FontSpec | undefined)[] {
  return primaryFonts(configuration).flatMap(withFallback)
}

export function applyFontFamily(widget: WidgetConfiguration, family: string): void {
  if (widget.type === 'slot') return
  if (widget.title?.font) {
    widget.title = { ...widget.title, font: { ...widget.title.font, family } }
  }
  if (widget.type === 'text' && widget.value?.font) {
    widget.value = { ...widget.value, font: { ...widget.value.font, family } }
  }
  if (widget.type === 'table' && widget.columns) {
    widget.columns = widget.columns.map((column) => (column.font ? { ...column, font: { ...column.font, family } } : column))
  }
  if (widget.type === 'track_map' && widget.position_font) {
    widget.position_font = { ...widget.position_font, family }
  }
}
