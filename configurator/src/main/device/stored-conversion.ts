import type { ConfigurationDocumentId } from '../../shared/configuration-schema'
import type {
  DeviceConfigurationSaveResult,
  DeviceError,
  DeviceErrorCode,
  DeviceResult,
  DeviceSession,
  DeviceState
} from '../../shared/device'
import { joinList, t } from '@shared/ui-text'
import type { ConfigLibraryService } from '../configs/config-library-service'
import { backupName } from '../firmware-update/board-backup'
import type { ImageLibraryService } from '../image-library/image-library-service'
import { plannedImages } from '../save-to-board/image-delivery'
import { boardMemory, imageBufferNeedsRestart } from '../save-to-board/memory-check'
import { failure } from './device-errors'
import type { DeviceService } from './device-service'
import { convertedFrom, refusedDocuments, type Converted, type RefusedDocument } from './old-documents'
import type { ToldRefusals } from './told-refusals'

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
  message?: string
  told: string[]
}

interface Copy {
  name?: string
  failed?: string
}

interface Written {
  saved: ConfigurationDocumentId[]
  refused: RefusedDocument[]
  notShown?: string
}

interface ConversionServices {
  device: () => DeviceService
  images: () => ImageLibraryService
  configs: ConfigLibraryService
  told: ToldRefusals
  onFailed: ((message: string) => void) | undefined
}

const SILENT: Outcome = { told: [] }

export class StoredDocumentConversion {
  private attempted = false
  private running = false

  constructor(private readonly services: ConversionServices) {}

  observe(state: DeviceState): void {
    if (state.status !== 'connected') {
      this.attempted = false
      return
    }
    if (this.attempted || this.running || state.activity || !state.session) return
    if (refusedDocuments(state.session).length === 0) return
    this.attempted = true
    this.running = true
    setTimeout(() => {
      void this.run().finally(() => {
        this.running = false
        this.observe(this.services.device().getState())
      })
    }, 0)
  }

  private async run(): Promise<void> {
    const device = this.services.device()
    const outcome = await device.operation(
      'save',
      () => this.convert(device),
      () => undefined
    )
    if (!outcome) {
      this.attempted = false
      return
    }
    const { onFailed, told } = this.services
    if (outcome.message === undefined || !onFailed) return
    onFailed(outcome.message)
    await told.record(outcome.told)
  }

  private async convert(device: DeviceService): Promise<Outcome> {
    const session = device.getState().session
    if (!session) return SILENT
    const documents = refusedDocuments(session)
    const stored = await device.documents.stored(documents)
    if (!stored.ok) return SILENT
    const converted = convertedFrom(session.info.boardId, documents, stored.value)
    const { told } = this.services
    if (converted.ready.length === 0 && (await told.untold(converted.refused)).length === 0) {
      return SILENT
    }
    const copy = await this.keepOriginal(session, converted)
    if (copy.failed !== undefined && converted.ready.length > 0) {
      return { message: t('firmware.storedConversion.copyFailed', { reason: copy.failed }), told: [] }
    }
    const written = await this.write(device, session, converted)
    if (!linked(device)) return SILENT
    const refused = await told.untold([...converted.refused, ...written.refused])
    return {
      message: messageAbout(copy.name, refused, written),
      told: refused.filter(({ passing }) => !passing).map(({ text }) => text)
    }
  }

  private async keepOriginal(
    session: DeviceSession,
    { original, ready, refused }: Converted
  ): Promise<Copy> {
    const { configs } = this.services
    const copied = [...ready, ...refused.filter(({ copyable }) => copyable)]
    if (copied.length === 0) return {}
    const kept = await configs.nameHolding(copied.map(({ text }) => text)).catch(() => undefined)
    if (kept !== undefined) return { name: kept }
    const saved = await configs.save({ name: backupName(session), json: original }, true)
    return saved.ok ? { name: saved.value.name } : { failed: saved.error.message }
  }

  private async write(
    device: DeviceService,
    session: DeviceSession,
    converted: Converted
  ): Promise<Written> {
    const imagesNeedRestart = await this.needsRestart(device, session, converted).catch(() => false)
    const json = JSON.stringify(converted.configuration)
    const saved: ConfigurationDocumentId[] = []
    const refused: RefusedDocument[] = []
    let restart = false
    let broken: DeviceError | undefined
    for (const old of converted.ready) {
      const result: DeviceResult<DeviceConfigurationSaveResult> = broken
        ? failure(broken)
        : await device.saveConfiguration(json, [old.document])
      if (result.ok) {
        saved.push(old.document)
        restart ||= result.value.rebootRequired || (old.document === 'dashboard' && imagesNeedRestart)
        continue
      }
      const passing = PASSING_ERRORS.includes(result.error.code)
      if (passing) broken = result.error
      refused.push({ ...old, reason: result.error.message, passing, copyable: true })
    }
    if (saved.length === 0 || !linked(device)) return { saved, refused }
    const shown = restart
      ? await device.rebootAndReconnect()
      : await device.applyConfiguration(json, saved)
    if (restart && shown.ok) this.attempted = true
    return shown.ok ? { saved, refused } : { saved, refused, notShown: shown.error.message }
  }

  private async needsRestart(
    device: DeviceService,
    session: DeviceSession,
    converted: Converted
  ): Promise<boolean> {
    if (!converted.ready.some(({ document }) => document === 'dashboard')) return false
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

function linked(device: DeviceService): boolean {
  return device.getState().status === 'connected'
}

function messageAbout(
  backup: string | undefined,
  refused: readonly RefusedDocument[],
  { saved, notShown }: Written
): string | undefined {
  const messages: string[] = []
  const copied = backup === undefined ? [] : refused.filter(({ copyable }) => copyable)
  const uncopied = refused.filter((entry) => !copied.includes(entry))
  if (backup !== undefined && copied.length > 0) {
    const values = { backup, ...namesAndReasons(copied) }
    messages.push(
      saved.length > 0
        ? t('firmware.storedConversion.partly', values)
        : t('firmware.storedConversion.failed', values)
    )
  }
  if (uncopied.length > 0) {
    messages.push(t('firmware.storedConversion.withoutCopy', namesAndReasons(uncopied)))
  }
  if (backup !== undefined && notShown !== undefined) {
    messages.push(t('firmware.storedConversion.notShown', { backup, reason: notShown }))
  }
  return messages.length > 0 ? messages.join('\n\n') : undefined
}

function namesAndReasons(refused: readonly RefusedDocument[]): { documents: string; reason: string } {
  return {
    documents: joinList(refused.map(({ document }) => t(`documents.labelLower.${document}`))),
    reason: [...new Set(refused.map((entry) => entry.reason))].join(' ')
  }
}
