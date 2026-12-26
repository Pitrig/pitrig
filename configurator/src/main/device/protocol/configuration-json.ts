import { toBoardDocument } from '../../../shared/board-form'
import { migrateConfigurationDocument } from '../../../shared/configuration-migrate'
import { withOwnFieldsRead } from '../../../shared/own-fields'
import { withSplitLists } from '../../../shared/split-lists'
import type { TelemetryConversionReport } from '../../../shared/telemetry-conversion'
import { t } from '@shared/ui-text'
import { boardName } from '@shared/board-names'
import {
  onlyUnknownNames,
  validateConfigurationDocument,
  type DocumentRules
} from '../../../shared/configuration-validate'
import {
  CONFIGURATION_DOCUMENT_IDS,
  type ConfigurationDocumentId,
  type WidgetConfiguration
} from '../../../shared/configuration-schema'
import { documentJson, documentLimitError } from '../../../shared/configuration-documents'
import {
  PITRIG_BOARD_IDS,
  type DeviceConfiguration,
  type PitrigBoardId
} from '../../../shared/device'

export class NewerConfigurationError extends Error {
  constructor(
    message: string,
    readonly board: PitrigBoardId
  ) {
    super(message)
  }
}

export function parseDeviceConfigurationJson(json: string, rules: DocumentRules): DeviceConfiguration {
  let value: unknown
  try {
    value = JSON.parse(json)
  } catch {
    throw new Error(t('device.configurationJson.configurationJsonIsMalformed'))
  }
  return parseDeviceConfigurationValue(value, rules)
}

export function parseDeviceConfigurationValue(
  value: unknown,
  rules: DocumentRules,
  report?: TelemetryConversionReport
): DeviceConfiguration {
  const migrated = migrateConfigurationDocument(value, report)
  const options = { supportedBoards: PITRIG_BOARD_IDS, rules }
  const result = validateConfigurationDocument(migrated, options)
  if (result.ok) return result.configuration
  if (onlyUnknownNames(migrated, options)) {
    throw new NewerConfigurationError(result.error, (migrated as DeviceConfiguration).board)
  }
  throw new Error(result.error)
}

export function configurationFileText(configuration: DeviceConfiguration): string {
  return `${JSON.stringify(withSplitLists(configuration), null, 2)}\n`
}

export function widgetCarrier(
  value: unknown,
  board: PitrigBoardId,
  fields?: unknown
): DeviceConfiguration {
  const carrier = {
    board,
    dashboard: { screens: [{ widgets: [value] }] },
    ...(fields === undefined ? {} : { own_fields: fields })
  }
  const { own_fields: carried, ...rest } = parseDeviceConfigurationValue(carrier, 'stored')
  return withOwnFieldsRead(rest, carried)
}

export function carriedWidget(document: DeviceConfiguration): WidgetConfiguration {
  const widget = document.dashboard?.screens?.[0]?.widgets?.[0]
  if (!widget) throw new Error(t('device.configurationJson.theFragmentHoldsNoWidget'))
  return widget
}

export function prepareDeviceConfigurationJson(
  json: string,
  expectedBoard: PitrigBoardId
): {
  configuration: DeviceConfiguration
  payloads: Record<ConfigurationDocumentId, string>
} {
  const configuration = parseDeviceConfigurationJson(json, 'draft')
  if (configuration.board !== expectedBoard) {
    throw new Error(t('device.configurationJson.configurationBoardMustRemainBoard', { board: boardName(expectedBoard) }))
  }
  const payloads = {} as Record<ConfigurationDocumentId, string>
  for (const document of CONFIGURATION_DOCUMENT_IDS) {
    const payload = toBoardDocument(documentJson(configuration, document), document)
    const limitError = documentLimitError(document, Buffer.byteLength(payload, 'utf8'))
    if (limitError) throw new Error(limitError)
    payloads[document] = payload
  }
  return { configuration, payloads }
}
