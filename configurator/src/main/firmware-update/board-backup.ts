import { MAXIMUM_CONFIGURATION_NAME } from '../../shared/config-library'
import {
  CONFIGURATION_DOCUMENT_IDS,
  type ConfigurationDocumentId
} from '../../shared/configuration-schema'
import type { DeviceConfiguration, DeviceSession } from '../../shared/device'
import { newerDocumentsReason } from '../../shared/newer-documents'
import type { ConfigLibraryService } from '../configs/config-library-service'
import { t } from '@shared/ui-text'

export interface BoardBackup {
  id: string
  name: string
  configuration: DeviceConfiguration
  documents: ConfigurationDocumentId[]
}

type BackupOutcome =
  | { ok: true; value: BoardBackup | undefined }
  | { ok: false; message: string }

function originalJson(texts: Partial<Record<ConfigurationDocumentId, string>>): string | undefined {
  try {
    return JSON.stringify(
      Object.assign({}, ...Object.values(texts).map((text) => JSON.parse(text ?? '{}') as object))
    )
  } catch {
    return undefined
  }
}

export function backupName(session: DeviceSession): string {
  return t('firmware.boardUpdate.backupName', {
    date: stamp(new Date()),
    version: session.info.firmwareVersion
  }).slice(0, MAXIMUM_CONFIGURATION_NAME)
}

export async function backUpBoard(
  library: ConfigLibraryService,
  session: DeviceSession,
  onStart: () => void,
  texts?: Partial<Record<ConfigurationDocumentId, string>>
): Promise<BackupOutcome> {
  const newer = newerDocumentsReason(session)
  if (newer) return { ok: false, message: newer }
  const documents = CONFIGURATION_DOCUMENT_IDS.filter(
    (document) => session.info.documents[document].outcome === 'valid'
  )
  if (documents.length === 0) return { ok: true, value: undefined }
  onStart()
  const name = backupName(session)
  const original = texts ? originalJson(texts) : undefined
  const saved = original
    ? await library.save({ name, json: original }, true)
    : await library.save({ name, json: JSON.stringify(session.configuration) })
  if (!saved.ok) {
    return {
      ok: false,
      message: t('firmware.boardUpdate.backupFailed', { reason: saved.error.message })
    }
  }
  return {
    ok: true,
    value: {
      id: saved.value.id,
      name: saved.value.name,
      configuration: session.configuration,
      documents
    }
  }
}

function stamp(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}
