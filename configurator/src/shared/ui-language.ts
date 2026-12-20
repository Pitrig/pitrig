export const UI_LANGUAGES = ['en', 'uk', 'ko', 'pl', 'de', 'es'] as const

export type UiLanguage = (typeof UI_LANGUAGES)[number]

export const UI_LANGUAGE_NAMES: Readonly<Record<UiLanguage, string>> = {
  en: 'English',
  uk: 'Українська',
  ko: '한국어',
  pl: 'Polski',
  de: 'Deutsch',
  es: 'Español'
}

export const MACHINE_TRANSLATED_LANGUAGES: ReadonlySet<UiLanguage> = new Set<UiLanguage>([
  'ko',
  'pl',
  'de',
  'es'
])

export const UI_TEXT_GLOBAL = 'pitrigUiText'

export const UI_LANGUAGE_GET_CHANNEL = 'ui-language:get' as const
export const UI_LANGUAGE_SET_CHANNEL = 'ui-language:set' as const
export const UI_LANGUAGE_RESTART_CHANNEL = 'ui-language:restart' as const
export const UI_LANGUAGE_CATALOG_CHANNEL = 'ui-language:catalog' as const

export interface UiText {
  language: UiLanguage
  strings: Readonly<Record<string, string>>
}

export interface UiLanguageSettings {
  active: UiLanguage
  chosen: UiLanguage | null
  system: UiLanguage
  unloaded: UiLanguage | null
  canRestart: boolean
}

export interface UiLanguageSetRequest {
  language: UiLanguage | null
}

export function isUiLanguage(value: unknown): value is UiLanguage {
  return typeof value === 'string' && (UI_LANGUAGES as readonly string[]).includes(value)
}

export function matchUiLanguage(preferred: readonly string[]): UiLanguage {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split(/[-_]/, 1)[0]
    if (isUiLanguage(base)) return base
  }
  return 'en'
}

export function uiTextOf(value: unknown): UiText | undefined {
  const candidate = value as Partial<UiText> | null
  const language: unknown = candidate?.language
  const strings: unknown = candidate?.strings
  if (!isUiLanguage(language) || typeof strings !== 'object' || strings === null) return undefined
  if (!Object.values(strings).every((text) => typeof text === 'string')) return undefined
  return { language, strings: strings as Readonly<Record<string, string>> }
}
