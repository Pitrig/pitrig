import type { FontLibraryEntry } from '@shared/font-library'
import { t } from '@shared/ui-text'

const ORIGIN_LABELS: Readonly<Record<FontLibraryEntry['origin'], string>> = {
  bundled: t('fonts.fontsPage.bundled'),
  imported: t('fonts.fontsPage.imported'),
  google: 'Google Fonts'
}

const CATEGORY_LABELS: Readonly<Record<string, string>> = {
  'Sans Serif': t('fonts.categories.sansSerif'),
  Serif: t('fonts.categories.serif'),
  Display: t('fonts.categories.display'),
  Handwriting: t('fonts.categories.handwriting'),
  Monospace: t('fonts.categories.monospace'),
  Icons: t('fonts.categories.icons'),
  Other: t('fonts.categories.other')
}

export function fontOriginLabel(origin: FontLibraryEntry['origin']): string {
  return ORIGIN_LABELS[origin]
}

export function fontCategoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category
}
