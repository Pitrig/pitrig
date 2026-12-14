import type { ConfigurationDocumentId } from '../../../shared/configuration-schema'
import type { DeviceResult } from '../../../shared/device'
import { readDeviceDocumentTexts, readStoredDeviceDocuments } from './device-config-commands'
import type { LinkOwner } from '../link-owner'
import type { StoredDocument } from './pitrig-protocol'

type DocumentRecords<T> = Promise<DeviceResult<Partial<Record<ConfigurationDocumentId, T>>>>

export class BoardDocumentReads {
  constructor(private readonly owner: LinkOwner) {}

  texts(documents: readonly ConfigurationDocumentId[]): DocumentRecords<string> {
    return readDeviceDocumentTexts(this.owner, documents)
  }

  stored(documents: readonly ConfigurationDocumentId[]): DocumentRecords<StoredDocument> {
    return readStoredDeviceDocuments(this.owner, documents)
  }
}
