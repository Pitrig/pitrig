import { type ApplicationConfiguration, type FontSpec } from '../configuration-schema'
import { allWidgetsOf } from '../configuration-access'
import { fontsOfWidget, primaryFonts } from '../document-fonts'
import { FONT_FAMILY_PATTERN, MAXIMUM_FONT_FAMILIES, MAXIMUM_FONT_SIZE_PX } from '../font-assets'
import { t } from '../ui-text'
import type { ProblemSite } from './structure'

export function findFontBudgetError(fonts: readonly (FontSpec | undefined)[]): string | undefined {
  const families = new Set(fonts.map((font) => font?.family))
  if (families.size > MAXIMUM_FONT_FAMILIES) {
    return t('validation.fonts.configurationReferencesMoreThanMaximum', { mAXIMUM_FONT_FAMILIES: MAXIMUM_FONT_FAMILIES })
  }
  return undefined
}

function isExplicit(font: FontSpec | undefined): boolean {
  return (
    font !== undefined &&
    typeof font.family === 'string' &&
    FONT_FAMILY_PATTERN.test(font.family) &&
    Number.isInteger(font.size_px) &&
    (font.size_px ?? 0) >= 1 &&
    (font.size_px ?? 0) <= MAXIMUM_FONT_SIZE_PX
  )
}

export function findFontError(
  configuration: ApplicationConfiguration,
  site: ProblemSite
): string | undefined {
  site.widgetId = undefined
  for (const widget of allWidgetsOf(configuration)) {
    if (!fontsOfWidget(widget).every(isExplicit)) {
      site.widgetId = widget.id
      return t('validation.fonts.everyDashboardFontMustExplicitly')
    }
  }
  return findFontBudgetError(primaryFonts(configuration))
}
