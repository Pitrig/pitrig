import type { SerialPort } from 'serialport'

import {
  type DeviceConfiguration,
  type DeviceErrorCode,
  type DeviceSession,
  type PitrigBoardId
} from '@shared/device'
import {
  CONFIGURATION_DOCUMENTS,
  CONFIGURATION_DOCUMENT_IDS,
  type ConfigurationDocumentId
} from '@shared/configuration-schema'
import { fromBoardDocument } from '@shared/board-form'
import { mergeDocuments } from '@shared/configuration-documents'
import { NewerConfigurationError, parseDeviceConfigurationJson } from './configuration-json'
import { t } from '@shared/ui-text'
import { DeviceServiceError } from '../device-errors'
import {
  CONFIGURATION_RESPONSE_PREFIX,
  requestResponse,
  type TrafficCallback
} from '../serial/serial-request'
import { CONTROL_PREFIX } from '@shared/control-protocol'
import type { DeviceDisplayPanel } from '@shared/display-panel'
import type { DisplayRotation } from '@shared/display-rotation'

export { requestResponse, sendControlCommand } from '../serial/serial-request'

const CONFIGURATION_TIMEOUT_MS = 2_000
const COMPOSITION_HOLD_MS = 10_000
const ASSET_CLEAR_TIMEOUT_MS = 30_000

export type StoredConfiguration = Pick<DeviceSession, 'configuration' | 'newerDocuments'>

export type BoardWrite = (port: SerialPort, onTraffic: TrafficCallback) => Promise<void>

function configurationTimeout(port: SerialPort, payloadBytes: number): number {
  const baud = Math.max(port.baudRate, 9_600)
  const transferMs = Math.ceil((payloadBytes * 10 * 1_000) / baud)
  return CONFIGURATION_TIMEOUT_MS + 2 * transferMs
}

function writeTimeout(port: SerialPort, payloadBytes: number): number {
  return configurationTimeout(port, payloadBytes) + COMPOSITION_HOLD_MS
}

export async function readDocumentText(
  port: SerialPort,
  document: ConfigurationDocumentId,
  onTraffic: TrafficCallback,
  rejectionCode: DeviceErrorCode = 'configuration_rejected'
): Promise<string> {
  const prefix = `${CONFIGURATION_RESPONSE_PREFIX}${document}:`
  const line = await requestResponse(
    port,
    `${CONTROL_PREFIX}GET:${document}\n`,
    prefix,
    configurationTimeout(port, CONFIGURATION_DOCUMENTS[document].maxPayload),
    onTraffic,
    rejectionCode
  )
  return line.slice(prefix.length)
}

async function readConfigurationDocument(
  port: SerialPort,
  document: ConfigurationDocumentId,
  expectedBoard: PitrigBoardId,
  onTraffic: TrafficCallback,
  rejectionCode: DeviceErrorCode = 'configuration_rejected'
): Promise<DeviceConfiguration> {
  const text = await readDocumentText(port, document, onTraffic, rejectionCode)
  let configuration: DeviceConfiguration
  try {
    configuration = parseDeviceConfigurationJson(fromBoardDocument(text), 'stored')
  } catch (error) {
    if (error instanceof NewerConfigurationError) {
      expectBoard(error.board, expectedBoard, rejectionCode)
      throw error
    }
    const message = error instanceof Error ? error.message : 'Unknown configuration error.'
    throw new DeviceServiceError('damaged_reply', message)
  }
  expectBoard(configuration.board, expectedBoard, rejectionCode)
  return configuration
}

function expectBoard(
  board: PitrigBoardId,
  expectedBoard: PitrigBoardId,
  rejectionCode: DeviceErrorCode
): void {
  if (board === expectedBoard) return
  throw new DeviceServiceError(
    rejectionCode,
    t('device.pitrigProtocol.theDeviceConfigurationBoardDoes')
  )
}

export async function readConfiguration(
  port: SerialPort,
  expectedBoard: PitrigBoardId,
  onTraffic: TrafficCallback,
  rejectionCode: DeviceErrorCode = 'configuration_rejected',
  yielding: () => boolean = () => false
): Promise<StoredConfiguration> {
  const documents = {} as Record<ConfigurationDocumentId, DeviceConfiguration>
  const newerDocuments: ConfigurationDocumentId[] = []
  for (const document of CONFIGURATION_DOCUMENT_IDS) {
    if (yielding()) {
      throw new DeviceServiceError('cancelled', t('device.lineExchange.theRequestWasCancelled'))
    }
    try {
      documents[document] = await readConfigurationDocument(
        port,
        document,
        expectedBoard,
        onTraffic,
        rejectionCode
      )
    } catch (error) {
      if (!(error instanceof NewerConfigurationError)) throw error
      documents[document] = { board: expectedBoard }
      newerDocuments.push(document)
    }
  }
  return { configuration: mergeDocuments(documents), newerDocuments }
}

export interface StoredDocument {
  schema: number
  json: string
}

export async function readStoredDocument(
  port: SerialPort,
  document: ConfigurationDocumentId,
  onTraffic: TrafficCallback
): Promise<StoredDocument | undefined> {
  const prefix = `${CONTROL_PREFIX}OK:STORED:${document}:`
  const line = await requestResponse(
    port,
    `${CONTROL_PREFIX}STORED:${document}\n`,
    prefix,
    configurationTimeout(port, CONFIGURATION_DOCUMENTS[document].maxPayload),
    onTraffic,
    'configuration_rejected'
  )
  const rest = line.slice(prefix.length)
  const separator = rest.indexOf(':')
  const schema = Number(rest.slice(0, separator))
  if (rest === 'absent' || separator < 0 || !Number.isInteger(schema)) return undefined
  return { schema, json: rest.slice(separator + 1) }
}

export async function applyConfiguration(
  port: SerialPort,
  document: ConfigurationDocumentId,
  payload: string,
  onTraffic: TrafficCallback
): Promise<void> {
  await requestResponse(
    port,
    `${CONTROL_PREFIX}APPLY:${document}:${payload}\n`,
    `${CONTROL_PREFIX}OK:APPLIED:${document}`,
    writeTimeout(port, Buffer.byteLength(payload, 'utf8')),
    onTraffic,
    'configuration_rejected'
  )
}

export async function validateConfiguration(
  port: SerialPort,
  document: ConfigurationDocumentId,
  payload: string,
  onTraffic: TrafficCallback
): Promise<void> {
  await requestResponse(
    port,
    `${CONTROL_PREFIX}VALIDATE:${document}:${payload}\n`,
    `${CONTROL_PREFIX}OK:VALID:${document}`,
    writeTimeout(port, Buffer.byteLength(payload, 'utf8')),
    onTraffic,
    'configuration_rejected'
  )
}

export async function saveConfiguration(
  port: SerialPort,
  document: ConfigurationDocumentId,
  payload: string,
  onTraffic: TrafficCallback
): Promise<void> {
  await requestResponse(
    port,
    `${CONTROL_PREFIX}SET:${document}:${payload}\n`,
    `${CONTROL_PREFIX}OK:SAVED:${document}:`,
    writeTimeout(port, Buffer.byteLength(payload, 'utf8')),
    onTraffic,
    'configuration_rejected'
  )
}

export async function resetConfiguration(
  port: SerialPort,
  onTraffic: TrafficCallback
): Promise<void> {
  await requestResponse(
    port,
    `${CONTROL_PREFIX}RESET\n`,
    `${CONTROL_PREFIX}OK:RESET:reboot_required=1`,
    writeTimeout(port, 0),
    onTraffic,
    'configuration_rejected'
  )
}

export async function resetConfigurationDocument(
  port: SerialPort,
  document: ConfigurationDocumentId,
  onTraffic: TrafficCallback
): Promise<void> {
  await requestResponse(
    port,
    `${CONTROL_PREFIX}RESET:${document}\n`,
    `${CONTROL_PREFIX}OK:RESET:${document}:`,
    writeTimeout(port, 0),
    onTraffic,
    'configuration_rejected'
  )
}

export async function clearImageAssets(
  port: SerialPort,
  onTraffic: TrafficCallback
): Promise<void> {
  await requestResponse(
    port,
    `${CONTROL_PREFIX}IMAGE:CLEAR\n`,
    `${CONTROL_PREFIX}OK:IMAGE:CLEARED:reboot_required=1`,
    ASSET_CLEAR_TIMEOUT_MS,
    onTraffic,
    'board_refused'
  )
}

export async function writeDisplayPanel(
  port: SerialPort,
  panel: DeviceDisplayPanel,
  onTraffic: TrafficCallback
): Promise<void> {
  await requestResponse(
    port,
    `${CONTROL_PREFIX}PANEL:${panel}\n`,
    `${CONTROL_PREFIX}OK:PANEL:${panel}:reboot_required=1`,
    writeTimeout(port, 0),
    onTraffic,
    'board_refused'
  )
}

export async function writeDisplayRotation(
  port: SerialPort,
  rotation: DisplayRotation,
  onTraffic: TrafficCallback
): Promise<void> {
  await requestResponse(
    port,
    `${CONTROL_PREFIX}ROTATION:${rotation}\n`,
    `${CONTROL_PREFIX}OK:ROTATION:${rotation}:reboot_required=1`,
    writeTimeout(port, 0),
    onTraffic,
    'board_refused'
  )
}

export async function clearFontAssets(
  port: SerialPort,
  onTraffic: TrafficCallback
): Promise<void> {
  await requestResponse(
    port,
    `${CONTROL_PREFIX}FONT:CLEAR\n`,
    `${CONTROL_PREFIX}OK:FONT:CLEARED:reboot_required=1`,
    ASSET_CLEAR_TIMEOUT_MS,
    onTraffic,
    'board_refused'
  )
}
