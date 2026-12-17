import { toBoardDocument } from '../../shared/board-form'
import { documentJson } from '../../shared/configuration-documents'
import {
  CONFIGURATION_DOCUMENTS,
  CONFIGURATION_DOCUMENT_IDS,
  type ApplicationConfiguration,
  type ConfigurationDocumentId
} from '../../shared/configuration-schema'

const MAXIMUM_CONFIGURATION_CHARACTERS = 393_216

export type ReportConfiguration = Partial<Record<ConfigurationDocumentId, string>>

export function reportConfiguration(json: string | undefined): ReportConfiguration | null {
  if (json === undefined) return null
  let configuration: ApplicationConfiguration
  try {
    configuration = JSON.parse(json) as ApplicationConfiguration
  } catch {
    return null
  }
  if (!configuration || typeof configuration !== 'object') return null
  const documents: ReportConfiguration = {}
  let characters = 0
  for (const id of CONFIGURATION_DOCUMENT_IDS) {
    if (!holdsDocument(configuration, id)) continue
    const text = boardForm(configuration, id)
    characters += text.length
    documents[id] = text
  }
  if (characters === 0 || characters > MAXIMUM_CONFIGURATION_CHARACTERS) return null
  return documents
}

function holdsDocument(configuration: ApplicationConfiguration, id: ConfigurationDocumentId): boolean {
  const source = configuration as unknown as Record<string, unknown>
  return CONFIGURATION_DOCUMENTS[id].sections.some((section) => source[section] !== undefined)
}

function boardForm(configuration: ApplicationConfiguration, id: ConfigurationDocumentId): string {
  const json = documentJson(configuration, id)
  try {
    return toBoardDocument(json, id)
  } catch {
    return json
  }
}
