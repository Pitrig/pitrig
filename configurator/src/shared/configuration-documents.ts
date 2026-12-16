import {
  CONFIGURATION_DOCUMENTS,
  CONFIGURATION_DOCUMENT_IDS,
  type ApplicationConfiguration,
  type ConfigurationDocumentId
} from './configuration-schema'
import { canonicalSectionJson } from './configuration-access'
import { t } from './ui-text'

const INDENTED_TEXT_ALLOWANCE = 4

export const MAXIMUM_CONFIGURATION_TEXT_SIZE =
  CONFIGURATION_DOCUMENT_IDS.reduce(
    (total, id) => total + CONFIGURATION_DOCUMENTS[id].maxPayload,
    0
  ) * INDENTED_TEXT_ALLOWANCE

export function documentOf(
  configuration: ApplicationConfiguration,
  id: ConfigurationDocumentId
): ApplicationConfiguration {
  const source = configuration as unknown as Record<string, unknown>
  const document: Record<string, unknown> = { board: configuration.board }
  for (const section of CONFIGURATION_DOCUMENTS[id].sections) {
    if (source[section] !== undefined) document[section] = source[section]
  }
  return document as unknown as ApplicationConfiguration
}

export function documentJson(
  configuration: ApplicationConfiguration,
  id: ConfigurationDocumentId
): string {
  return JSON.stringify(documentOf(configuration, id))
}

export function documentPayloadBytes(
  configuration: ApplicationConfiguration,
  id: ConfigurationDocumentId
): number {
  return new TextEncoder().encode(documentJson(configuration, id)).length
}

export function documentLimitError(
  id: ConfigurationDocumentId,
  bytes: number
): string | undefined {
  const limit = CONFIGURATION_DOCUMENTS[id].maxPayload
  if (bytes <= limit) return undefined
  return t('validation.configuration.documentExceedsDeviceLimit', {
    document: t(`documents.labelLower.${id}`),
    limit
  })
}

export function mergeDocument(
  configuration: ApplicationConfiguration,
  id: ConfigurationDocumentId,
  document: ApplicationConfiguration
): ApplicationConfiguration {
  const source = document as unknown as Record<string, unknown>
  const merged = { ...configuration, board: document.board } as unknown as Record<string, unknown>
  for (const section of CONFIGURATION_DOCUMENTS[id].sections) {
    if (source[section] === undefined) delete merged[section]
    else merged[section] = source[section]
  }
  return merged as unknown as ApplicationConfiguration
}

export function mergeDocuments(
  documents: Record<ConfigurationDocumentId, ApplicationConfiguration>
): ApplicationConfiguration {
  let merged = { board: documents.dashboard.board } as ApplicationConfiguration
  for (const id of CONFIGURATION_DOCUMENT_IDS) {
    merged = mergeDocument(merged, id, documents[id])
  }
  return merged
}

export function documentsDiffering(
  draft: ApplicationConfiguration | undefined,
  board: ApplicationConfiguration | undefined
): ConfigurationDocumentId[] {
  if (!draft) return []
  if (!board) return [...CONFIGURATION_DOCUMENT_IDS]
  return CONFIGURATION_DOCUMENT_IDS.filter((id) => !sameDocument(draft, board, id))
}

function sameDocument(
  left: ApplicationConfiguration,
  right: ApplicationConfiguration,
  id: ConfigurationDocumentId
): boolean {
  const leftDocument = documentOf(left, id) as unknown as Record<string, unknown>
  const rightDocument = documentOf(right, id) as unknown as Record<string, unknown>
  const keys = Object.keys(leftDocument)
  if (keys.every((key) => leftDocument[key] === rightDocument[key])) {
    if (keys.length === Object.keys(rightDocument).length) return true
  }
  return canonicalDocumentJson(leftDocument) === canonicalDocumentJson(rightDocument)
}

function canonicalDocumentJson(document: Record<string, unknown>): string {
  const keys = Object.keys(document).filter((key) => document[key] !== undefined).sort()
  return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalSectionJson(document[key])}`).join(',')}}`
}

export function isConfigurationDocumentId(value: string): value is ConfigurationDocumentId {
  return (CONFIGURATION_DOCUMENT_IDS as readonly string[]).includes(value)
}
