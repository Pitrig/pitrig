import { app } from 'electron'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  isUiLanguage,
  matchUiLanguage,
  UI_TEXT_GLOBAL,
  uiTextOf,
  type UiLanguage,
  type UiText
} from '../../shared/ui-language'
import { UI_CATALOG_FILES } from './ui-catalog-files'

export const UI_LANGUAGE_FILE = join(app.getPath('userData'), 'language.json')

export function readChosenUiLanguage(): UiLanguage | null {
  try {
    const stored: unknown = JSON.parse(readFileSync(UI_LANGUAGE_FILE, 'utf8'))
    const language = (stored as { language?: unknown } | null)?.language
    return isUiLanguage(language) ? language : null
  } catch {
    return null
  }
}

const ENGLISH: UiText = { language: 'en', strings: {} }

function loadUiText(language: UiLanguage): UiText {
  if (language === 'en') return ENGLISH
  try {
    const loaded = uiTextOf(JSON.parse(readFileSync(UI_CATALOG_FILES[language], 'utf8')))
    if (loaded?.language === language) return loaded
    console.error(`[ui-language] the ${language} catalog is not valid; using English`)
  } catch (error) {
    console.error(`[ui-language] the ${language} catalog could not be read; using English`, error)
  }
  return ENGLISH
}

export const SYSTEM_UI_LANGUAGE = matchUiLanguage(app.getPreferredSystemLanguages())

const STARTUP_REQUEST = readChosenUiLanguage() ?? SYSTEM_UI_LANGUAGE

export const STARTUP_UI_TEXT = loadUiText(STARTUP_REQUEST)

export const STARTUP_UI_LANGUAGE = STARTUP_UI_TEXT.language

export const UNLOADED_UI_LANGUAGE =
  STARTUP_UI_LANGUAGE === STARTUP_REQUEST ? null : STARTUP_REQUEST

Reflect.set(globalThis, UI_TEXT_GLOBAL, STARTUP_UI_TEXT)
