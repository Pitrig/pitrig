import { boardName } from '@shared/board-names'
import { t } from '@shared/ui-text'
import { mergeDocument } from '../../shared/configuration-documents'
import {
  CONFIGURATION_SCHEMA_VERSION,
  type ConfigurationDocumentId
} from '../../shared/configuration-schema'
import type { DeviceConfiguration, DeviceSession, PitrigBoardId } from '../../shared/device'
import {
  NewerConfigurationError,
  parseDeviceConfigurationJson,
  prepareDeviceConfigurationJson
} from './protocol/configuration-json'
import type { StoredDocument } from './protocol/pitrig-protocol'

const CONVERTED_DOCUMENTS: readonly ConfigurationDocumentId[] = ['protocol', 'modules', 'dashboard']

export interface OldDocument {
  document: ConfigurationDocumentId
  text: string
}

export interface RefusedDocument extends OldDocument {
  reason: string
  passing: boolean
  copyable: boolean
}

export interface Converted {
  configuration: DeviceConfiguration
  original: string
  ready: OldDocument[]
  refused: RefusedDocument[]
}

export function refusedDocuments(session: DeviceSession): ConfigurationDocumentId[] {
  if (session.info.schemaVersion !== CONFIGURATION_SCHEMA_VERSION) return []
  if (session.newerDocuments.length > 0) return []
  return CONVERTED_DOCUMENTS.filter((document) => {
    const outcome = session.info.documents[document].outcome
    return outcome === 'rejected' || outcome === 'unsupported_schema'
  })
}

export function convertedFrom(
  board: PitrigBoardId,
  documents: readonly ConfigurationDocumentId[],
  stored: Partial<Record<ConfigurationDocumentId, StoredDocument>>
): Converted {
  let configuration: DeviceConfiguration = { board }
  const original: Record<string, unknown> = { board }
  const ready: OldDocument[] = []
  const refused: RefusedDocument[] = []
  for (const document of documents) {
    const record = stored[document]
    if (!record || record.schema > CONFIGURATION_SCHEMA_VERSION || holdsTable(record.json)) continue
    const old = { document, text: record.json }
    const parsed = attempt(() => readFor(board, record.json))
    if (!parsed.ok) {
      if (parsed.newer && record.schema === CONFIGURATION_SCHEMA_VERSION) continue
      refused.push({ ...old, reason: parsed.reason, passing: false, copyable: false })
      continue
    }
    Object.assign(original, JSON.parse(record.json) as object)
    const alone = mergeDocument({ board }, document, parsed.value)
    const checked = attempt(() => prepareDeviceConfigurationJson(JSON.stringify(alone), board))
    if (checked.ok) {
      configuration = mergeDocument(configuration, document, parsed.value)
      ready.push(old)
    } else {
      refused.push({ ...old, reason: checked.reason, passing: false, copyable: true })
    }
  }
  return { configuration, original: JSON.stringify(original), ready, refused }
}

type Attempt<T> = { ok: true; value: T } | { ok: false; reason: string; newer: boolean }

function attempt<T>(work: () => T): Attempt<T> {
  try {
    return { ok: true, value: work() }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    return { ok: false, reason, newer: error instanceof NewerConfigurationError }
  }
}

function readFor(board: PitrigBoardId, json: string): DeviceConfiguration {
  const configuration = parseDeviceConfigurationJson(json, 'stored')
  if (configuration.board === board) return configuration
  throw new Error(
    t('device.configurationJson.configurationBoardMustRemainBoard', { board: boardName(board) })
  )
}

function holdsTable(json: string): boolean {
  try {
    const value = JSON.parse(json) as { fields?: unknown; dashboard?: { fields?: unknown } }
    return value.fields !== undefined || value.dashboard?.fields !== undefined
  } catch {
    return true
  }
}
