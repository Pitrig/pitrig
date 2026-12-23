import { UI_TEXT_GLOBAL, uiTextOf, type UiLanguage } from './ui-language'
import type { UiStringKey, UiStringParameters } from './ui-string-keys'
import { EN_UI_STRINGS } from './ui-strings-en'

type UiStringValues<K extends UiStringKey> = K extends keyof UiStringParameters
  ? [UiStringParameters[K]]
  : []

type UiStringArguments = Readonly<Record<string, string | number>>

type UiStringTable = Readonly<Record<string, string>>

const injected = uiTextOf(Reflect.get(globalThis, UI_TEXT_GLOBAL))

export const UI_LANGUAGE: UiLanguage = injected?.language ?? 'en'

const CATALOG: UiStringTable = injected?.strings ?? EN_UI_STRINGS
const PLURALS = new Intl.PluralRules(UI_LANGUAGE)
const ENGLISH_PLURALS = new Intl.PluralRules('en')
const PLACEHOLDER = /\{(\w+)\}/g

function lookup(
  table: UiStringTable,
  plurals: Intl.PluralRules,
  key: string,
  count: unknown
): string | undefined {
  if (typeof count === 'number') {
    const form = table[`${key}#${plurals.select(count)}`] ?? table[`${key}#other`]
    if (form !== undefined) return form
  }
  return table[key]
}

function templateOf(key: string, values: UiStringArguments | undefined): string {
  const count = values?.count
  const translated = lookup(CATALOG, PLURALS, key, count)
  return translated ?? lookup(EN_UI_STRINGS, ENGLISH_PLURALS, key, count) ?? key
}

export function translationOf(key: string): string | undefined {
  return CATALOG[key]
}

export function joinList(entries: readonly string[], type: Intl.ListFormatType = 'conjunction'): string {
  return new Intl.ListFormat(UI_LANGUAGE, { type }).format(entries)
}

export function formatList(entries: readonly string[], shown: number): string {
  const head = entries.slice(0, shown)
  const rest = entries.length - head.length
  return rest > 0
    ? t('common.listAndMore', { shown: head.join(', '), rest })
    : head.join(', ')
}

export function t<K extends UiStringKey>(key: K, ...values: UiStringValues<K>): string {
  const parameters = values[0] as UiStringArguments | undefined
  const template = templateOf(key, parameters)
  if (parameters === undefined) return template
  return template.replace(PLACEHOLDER, (hole, name: string) => {
    const value = parameters[name]
    return value === undefined ? hole : String(value)
  })
}
