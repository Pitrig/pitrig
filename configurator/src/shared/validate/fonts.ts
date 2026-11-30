import { type ApplicationConfiguration, type FontSpec } from '../configuration-schema'
import { documentFonts, primaryFonts } from '../document-fonts'
import { FONT_FAMILY_PATTERN, MAXIMUM_FONT_FAMILIES, MAXIMUM_FONT_SIZE_PX } from '../font-assets'
import { t } from '../ui-text'

export function findFontBudgetError(fonts: readonly (FontSpec | undefined)[]): string | undefined {
  const families = new Set(fonts.map((font) => font?.family))
  if (families.size > MAXIMUM_FONT_FAMILIES) {
    return t('validation.fonts.configurationReferencesMoreThanMaximum', { mAXIMUM_FONT_FAMILIES: MAXIMUM_FONT_FAMILIES })
  }
  return undefined
}

export function findFontError(configuration: ApplicationConfiguration): string | undefined {
  for (const font of documentFonts(configuration)) {
    if (
      !font ||
      typeof font.family !== 'string' ||
      !FONT_FAMILY_PATTERN.test(font.family) ||
      !Number.isInteger(font.size_px) ||
      (font.size_px ?? 0) < 1 ||
      (font.size_px ?? 0) > MAXIMUM_FONT_SIZE_PX
    ) {
      return t('validation.fonts.everyDashboardFontMustExplicitly')
    }
  }
  return findFontBudgetError(primaryFonts(configuration))
}
