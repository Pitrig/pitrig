import { isSetColor } from './color-alpha'
import { allWidgetsOf, arrayOf } from './configuration-access'
import type {
  ApplicationConfiguration,
  FontSpec,
  WidgetConfiguration
} from './configuration-schema'

export interface FontPlace {
  path: string
  font: FontSpec | undefined
  drawn: boolean
  replace: (font: FontSpec) => void
}

function tableFontPlaces(widget: Extract<WidgetConfiguration, { type: 'table' }>): FontPlace[] {
  let copied: typeof widget.columns
  return arrayOf(widget.columns).map((column, index) => ({
    path: `columns.${index}.font`,
    font: column?.font,
    drawn: true,
    replace: (font) => {
      if (!copied || widget.columns !== copied) copied = [...arrayOf(widget.columns)]
      copied[index] = { ...copied[index], font }
      widget.columns = copied
    }
  }))
}

function contentFontPlaces(widget: WidgetConfiguration): FontPlace[] {
  switch (widget.type) {
    case 'text':
      return [
        {
          path: 'value.font',
          font: widget.value?.font,
          drawn: true,
          replace: (font) => (widget.value = { ...widget.value, font })
        }
      ]
    case 'track_map':
      return [
        {
          path: 'position_font',
          font: widget.position_font,
          drawn: isSetColor(widget.position_color),
          replace: (font) => (widget.position_font = font)
        }
      ]
    case 'table':
      return tableFontPlaces(widget)
    case 'shape':
    case 'bar':
    case 'arc':
    case 'indicator':
    case 'graph':
    case 'image':
    case 'slot':
      return []
    default:
      widget satisfies never
      return []
  }
}

export function fontPlacesOf(widget: WidgetConfiguration): FontPlace[] {
  return [
    {
      path: 'title.font',
      font: widget.title?.font,
      drawn: widget.type !== 'slot' && Boolean(widget.title?.text),
      replace: (font) => (widget.title = { ...widget.title, font })
    },
    ...contentFontPlaces(widget)
  ]
}

function widgetFonts(widget: WidgetConfiguration): (FontSpec | undefined)[] {
  return fontPlacesOf(widget)
    .filter(({ drawn }) => drawn)
    .map(({ font }) => font)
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
  for (const { font, replace } of fontPlacesOf(widget)) {
    if (font) replace({ ...font, family })
  }
}
