import {
  CONFIGURATION_DOCUMENT_IDS,
  type ApplicationConfiguration
} from './configuration-schema'
import { documentLimitError, documentPayloadBytes } from './configuration-documents'
import { t } from './ui-text'
import { findControlsError } from './validate/controls'
import { findDraftError } from './validate/draft-rules'
import { findFontError } from './validate/fonts'
import { findHardwareError } from './validate/hardware'
import { findLabelSetError } from './validate/labels'
import { findLedGroupError } from './validate/led-groups'
import { findLedProfileError } from './validate/led-profiles'
import { findOwnFieldError } from './validate/own-fields'
import { findRangeError } from './validate/ranges'
import { findUnknownProperty } from './validate/schema-keys'
import { findScreenError, type ProblemSite } from './validate/structure'
import { findTransportError } from './validate/transport'
import { type DocumentRules, type UnknownNames } from './validate/values'

export type { DocumentRules }

interface ValidateOptions {
  supportedBoards: readonly string[]
  rules: DocumentRules
}

export type ValidationResult =
  | { ok: true; configuration: ApplicationConfiguration }
  | { ok: false; error: string; widgetId?: string }

export interface DraftValidation {
  stored: ValidationResult
  draft: ValidationResult
}

export function validateConfigurationDocument(
  value: unknown,
  options: ValidateOptions
): ValidationResult {
  return validateCatching(value, options, 'reject')
}

export function validateDraft(
  value: unknown,
  supportedBoards: readonly string[]
): DraftValidation {
  const stored = validateCatching(value, { supportedBoards, rules: 'stored' }, 'reject')
  if (!stored.ok) return { stored, draft: stored }
  try {
    const site: ProblemSite = {}
    const error = findDraftError(stored.configuration, site)
    return { stored, draft: error ? failure(error, site) : stored }
  } catch (error) {
    return { stored, draft: unreadable(error) }
  }
}

export function onlyUnknownNames(value: unknown, options: ValidateOptions): boolean {
  return (
    !validateCatching(value, options, 'reject').ok &&
    validateCatching(value, options, 'accept').ok
  )
}

function failure(error: string, site: ProblemSite): ValidationResult {
  return site.widgetId === undefined ? { ok: false, error } : { ok: false, error, widgetId: site.widgetId }
}

function unreadable(error: unknown): ValidationResult {
  const detail = error instanceof Error && error.message ? ` (${error.message})` : ''
  return { ok: false, error: t('validation.configuration.theConfigurationCouldNotBe', { detail }) }
}

function validateCatching(
  value: unknown,
  options: ValidateOptions,
  unknownNames: UnknownNames
): ValidationResult {
  try {
    return validate(value, options, unknownNames)
  } catch (error) {
    return unreadable(error)
  }
}

function validate(
  value: unknown,
  options: ValidateOptions,
  unknownNames: UnknownNames
): ValidationResult {
  if (!isObject(value)) {
    return { ok: false, error: t('validation.configuration.configurationMustBeAJson') }
  }
  const configuration = value as unknown as ApplicationConfiguration
  if (
    typeof configuration.board !== 'string' ||
    !options.supportedBoards.includes(configuration.board)
  ) {
    return { ok: false, error: t('validation.configuration.configurationMustTargetASupported') }
  }
  const unknown = findUnknownProperty(value, 'ApplicationConfiguration', '', unknownNames)
  if (unknown) return { ok: false, error: unknown }

  const hardwareError = findHardwareError(configuration, unknownNames)
  if (hardwareError) return { ok: false, error: hardwareError }

  const groupError =
    findOwnFieldError(configuration) ??
    findLedGroupError(configuration, unknownNames) ??
    findLedProfileError(configuration)
  if (groupError) return { ok: false, error: groupError }

  const site: ProblemSite = {}
  const screenError = findScreenError(configuration, unknownNames, site)
  if (screenError) return failure(screenError, site)

  const rangeError = findRangeError(configuration)
  if (rangeError) return { ok: false, error: rangeError }

  const controlsError = findControlsError(configuration, unknownNames)
  if (controlsError) return { ok: false, error: controlsError }

  const transportError = findTransportError(configuration)
  if (transportError) return { ok: false, error: transportError }

  const fontError = findFontError(configuration, site)
  if (fontError) return failure(fontError, site)

  const labelError = findLabelSetError(configuration, unknownNames)
  if (labelError) return { ok: false, error: labelError }

  for (const document of CONFIGURATION_DOCUMENT_IDS) {
    const limitError = documentLimitError(document, documentPayloadBytes(configuration, document))
    if (limitError) return { ok: false, error: limitError }
  }
  const draftSite: ProblemSite = {}
  const draftError =
    options.rules === 'draft' ? findDraftError(configuration, draftSite) : undefined
  if (draftError) return failure(draftError, draftSite)
  return { ok: true, configuration }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
