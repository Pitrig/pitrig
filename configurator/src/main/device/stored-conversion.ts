import { documentOf, mergeDocument } from '../../shared/configuration-documents'
import {
  CONFIGURATION_SCHEMA_VERSION,
  type ConfigurationDocumentId
} from '../../shared/configuration-schema'
import type {
  DeviceConfiguration,
  DeviceError,
  DeviceErrorCode,
  DeviceSession,
  DeviceState
} from '../../shared/device'
import { t } from '@shared/ui-text'
import type { ConfigLibraryService } from '../configs/config-library-service'
import { backupName } from '../firmware-update/board-backup'
import type { ImageLibraryService } from '../image-library/image-library-service'
import { plannedImages } from '../save-to-board/image-delivery'
import { boardMemory, imageBufferNeedsRestart } from '../save-to-board/memory-check'
import { parseDeviceConfigurationJson } from './protocol/configuration-json'
import type { DeviceService } from './device-service'

const CONVERTED_DOCUMENTS: readonly ConfigurationDocumentId[] = ['protocol', 'modules', 'dashboard']
const PASSING_ERRORS: readonly DeviceErrorCode[] = [
  'busy',
  'board_busy',
  'cancelled',
  'damaged_reply',
  'no_answer',
  'port_missing',
  'serial_error'
]

interface Outcome {
  settled: boolean
  message?: string
}

interface Converted {
  configuration: DeviceConfiguration
  documents: ConfigurationDocumentId[]
  original: string
}

interface ConversionServices {
  device: () => DeviceService
  images: () => ImageLibraryService
  configs: ConfigLibraryService
  onFailed: (message: string) => void
}

const SETTLED: Outcome = { settled: true }

export class StoredDocumentConversion {
  private readonly settled = new Set<string>()
  private readonly attempted = new Set<string>()
  private readonly copies = new Map<string, string>()
  private running = false

  constructor(private readonly services: ConversionServices) {}

  observe(state: DeviceState): void {
    if (state.status !== 'connected') {
      this.attempted.clear()
      return
    }
    const session = state.session
    if (state.activity || !session || this.running) return
    if (refusedDocuments(session).length === 0) return
    const key = `${session.info.boardId}:${JSON.stringify(session.info.documents)}`
    if (this.settled.has(key) || this.attempted.has(key)) return
    this.attempted.add(key)
    this.running = true
    setTimeout(() => {
      void this.run(key).finally(() => {
        this.running = false
        this.observe(this.services.device().getState())
      })
    }, 0)
  }

  private async run(key: string): Promise<void> {
    const device = this.services.device()
    const outcome = await device.operation(
      'save',
      () => this.convert(device, key),
      () => undefined
    )
    if (!outcome) {
      this.attempted.delete(key)
      return
    }
    if (outcome.settled) this.settled.add(key)
    if (outcome.message !== undefined) this.services.onFailed(outcome.message)
  }

  private async convert(device: DeviceService, key: string): Promise<Outcome> {
    const session = device.getState().session
    if (!session) return { settled: false }
    const documents = refusedDocuments(session)
    const stored = await device.documents.stored(documents)
    if (!stored.ok) return { settled: !passing(stored.error) }
    const converted = convertedFrom(session, documents, stored.value)
    if (!converted) return SETTLED
    const copy = await this.keepOriginal(session, converted, key)
    if (!copy.ok) {
      return { settled: false, message: t('firmware.storedConversion.copyFailed', { reason: copy.reason }) }
    }
    const restart = await this.needsRestart(device, session, converted).catch(() => false)
    const json = JSON.stringify(converted.configuration)
    const saved = await device.saveConfiguration(json, converted.documents)
    if (!saved.ok) {
      return { settled: !passing(saved.error), ...told(device, 'failed', copy.name, saved.error) }
    }
    const shown = restart || saved.value.rebootRequired
      ? await device.rebootAndReconnect()
      : await device.applyConfiguration(json, converted.documents)
    return shown.ok ? SETTLED : { settled: true, ...told(device, 'notShown', copy.name, shown.error) }
  }

  private async keepOriginal(
    session: DeviceSession,
    converted: Converted,
    key: string
  ): Promise<{ ok: true; name: string } | { ok: false; reason: string }> {
    const kept = this.copies.get(key)
    if (kept !== undefined) return { ok: true, name: kept }
    const saved = await this.services.configs.save(
      { name: backupName(session), json: converted.original },
      true
    )
    if (!saved.ok) return { ok: false, reason: saved.error.message }
    this.copies.set(key, saved.value.name)
    return { ok: true, name: saved.value.name }
  }

  private async needsRestart(
    device: DeviceService,
    session: DeviceSession,
    converted: Converted
  ): Promise<boolean> {
    if (!converted.documents.includes('dashboard')) return false
    const library = this.services.images()
    const plan = await plannedImages({
      configuration: converted.configuration,
      session,
      keepBoardImages: true,
      library
    })
    if (!plan.ok) return false
    return imageBufferNeedsRestart({ session, changed: ['dashboard'] }, plan.value, {
      restarts: false,
      library,
      memory: () => boardMemory(device)
    })
  }
}

function passing(error: DeviceError): boolean {
  return PASSING_ERRORS.includes(error.code)
}

function told(
  device: DeviceService,
  text: 'failed' | 'notShown',
  backup: string,
  error: DeviceError
): { message?: string } {
  if (device.getState().status !== 'connected') return {}
  return { message: t(`firmware.storedConversion.${text}`, { backup, reason: error.message }) }
}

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

function convertedFrom(
  session: DeviceSession,
  documents: readonly ConfigurationDocumentId[],
  stored: Partial<Record<ConfigurationDocumentId, { schema: number; json: string }>>
): Converted | undefined {
  let configuration: DeviceConfiguration = session.configuration
  const original: Record<string, unknown> = { board: session.info.boardId }
  const written: ConfigurationDocumentId[] = []
  for (const document of documents) {
    const record = stored[document]
    if (!record || record.schema > CONFIGURATION_SCHEMA_VERSION || holdsTable(record.json)) continue
    let parsed: DeviceConfiguration
    try {
      parsed = parseDeviceConfigurationJson(record.json, 'stored')
    } catch {
      continue
    }
    if (parsed.board !== session.info.boardId) continue
    configuration = mergeDocument(configuration, document, documentOf(parsed, document))
    Object.assign(original, JSON.parse(record.json) as object)
    written.push(document)
  }
  if (written.length === 0) return undefined
  return { configuration, documents: written, original: JSON.stringify(original) }
}
