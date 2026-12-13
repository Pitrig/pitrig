import { MAXIMUM_CONFIGURATION_NAME } from '../../shared/config-library'
import { documentOf, mergeDocument } from '../../shared/configuration-documents'
import {
  CONFIGURATION_SCHEMA_VERSION,
  type ConfigurationDocumentId
} from '../../shared/configuration-schema'
import type { DeviceConfiguration, DeviceSession, DeviceState } from '../../shared/device'
import { t } from '@shared/ui-text'
import type { ConfigLibraryService } from '../configs/config-library-service'
import { parseDeviceConfigurationJson } from './protocol/configuration-json'
import type { DeviceService } from './device-service'

const CONVERTED_DOCUMENTS: readonly ConfigurationDocumentId[] = ['protocol', 'modules', 'dashboard']

function holdsTable(json: string): boolean {
  try {
    const value = JSON.parse(json) as { fields?: unknown; dashboard?: { fields?: unknown } }
    return value.fields !== undefined || value.dashboard?.fields !== undefined
  } catch {
    return true
  }
}

function refusedDocuments(session: DeviceSession): ConfigurationDocumentId[] {
  if (session.info.schemaVersion !== CONFIGURATION_SCHEMA_VERSION) return []
  if (session.newerDocuments.length > 0) return []
  return CONVERTED_DOCUMENTS.filter((document) => {
    const outcome = session.info.documents[document].outcome
    return outcome === 'rejected' || outcome === 'unsupported_schema'
  })
}

function stamp(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

export class StoredDocumentConversion {
  private readonly handled = new Set<string>()
  private running = false

  constructor(
    private readonly device: () => DeviceService,
    private readonly library: ConfigLibraryService
  ) {}

  observe(state: DeviceState): void {
    const session = state.session
    if (state.status !== 'connected' || state.activity || !session || this.running) return
    const documents = refusedDocuments(session)
    if (documents.length === 0) return
    const key = `${session.info.boardId}:${JSON.stringify(session.info.documents)}`
    if (this.handled.has(key)) return
    this.handled.add(key)
    this.running = true
    setTimeout(() => {
      void this.convert(session, documents).finally(() => {
        this.running = false
      })
    }, 0)
  }

  private async convert(
    session: DeviceSession,
    documents: readonly ConfigurationDocumentId[]
  ): Promise<void> {
    const device = this.device()
    const stored = await device.documents.stored(documents)
    if (!stored.ok) return
    let converted: DeviceConfiguration = session.configuration
    const original: Record<string, unknown> = { board: session.info.boardId }
    const written: ConfigurationDocumentId[] = []
    for (const document of documents) {
      const record = stored.value[document]
      if (!record || record.schema > CONFIGURATION_SCHEMA_VERSION || holdsTable(record.json)) {
        continue
      }
      let parsed: DeviceConfiguration
      try {
        parsed = parseDeviceConfigurationJson(record.json, 'stored')
      } catch {
        continue
      }
      if (parsed.board !== session.info.boardId) continue
      converted = mergeDocument(converted, document, documentOf(parsed, document))
      Object.assign(original, JSON.parse(record.json) as object)
      written.push(document)
    }
    if (written.length === 0) return
    const name = t('firmware.boardUpdate.backupName', {
      date: stamp(new Date()),
      version: session.info.firmwareVersion
    }).slice(0, MAXIMUM_CONFIGURATION_NAME)
    const backup = await this.library.save({ name, json: JSON.stringify(original) }, true)
    if (!backup.ok) return
    const json = JSON.stringify(converted)
    const saved = await device.saveConfiguration(json, written)
    if (!saved.ok) return
    await device.applyConfiguration(json, written)
  }
}
