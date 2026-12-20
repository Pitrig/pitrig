import de from './catalogs/ui-strings-de.json?commonjs-external&asset'
import es from './catalogs/ui-strings-es.json?commonjs-external&asset'
import ko from './catalogs/ui-strings-ko.json?commonjs-external&asset'
import pl from './catalogs/ui-strings-pl.json?commonjs-external&asset'
import uk from './catalogs/ui-strings-uk.json?commonjs-external&asset'

import type { UiLanguage } from '../../shared/ui-language'

export const UI_CATALOG_FILES: Readonly<Record<Exclude<UiLanguage, 'en'>, string>> = {
  uk,
  ko,
  pl,
  de,
  es
}
