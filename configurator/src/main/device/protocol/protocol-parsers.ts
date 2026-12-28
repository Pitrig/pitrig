import {
  BOARD_PROFILES,
  PITRIG_BOARD_IDS,
  type ConfigurationDocumentOutcome,
  type ConfigurationDocumentState,
  type DeviceHealth,
  type DeviceInfo,
  type DeviceResetCause,
  type DeviceStartupPhase,
  type PitrigBoardId
} from '@shared/device'
import {
  CONFIGURATION_DOCUMENT_IDS,
  type ConfigurationDocumentId
} from '@shared/configuration-schema'
import { DeviceServiceError } from '../device-errors'
import { t } from '@shared/ui-text'
import { CONTROL_PREFIX } from '@shared/control-protocol'
import type { DeviceDisplayPanel } from '@shared/display-panel'
import { isDisplayRotation, type DisplayRotation } from '@shared/display-rotation'

export function parseDisplayPanel(line: string, panelCount: number): DeviceDisplayPanel {
  const prefix = `${CONTROL_PREFIX}OK:PANEL:`
  const value = line.startsWith(prefix) ? line.slice(prefix.length).trim() : ''
  if (value === 'check') return 'check'
  const panel = /^[0-9]$/.test(value) ? Number(value) : Number.NaN
  if (Number.isInteger(panel) && panel < panelCount) return panel
  throw new DeviceServiceError('not_pitrig', t('device.protocolParsers.theDeviceReturnedMalformedInfo'))
}

export function parseDisplayRotation(line: string): DisplayRotation {
  const prefix = `${CONTROL_PREFIX}OK:ROTATION:`
  const value = line.startsWith(prefix) ? Number(line.slice(prefix.length).trim()) : Number.NaN
  if (isDisplayRotation(value)) return value
  throw new DeviceServiceError('not_pitrig', t('device.protocolParsers.theDeviceReturnedMalformedInfo'))
}

export function parseFields(line: string, prefix: string, fieldName: string): Map<string, string> {
  const fields = new Map<string, string>()
  for (const entry of line.slice(prefix.length).split(',')) {
    const separator = entry.indexOf('=')
    if (separator <= 0) {
      throw new DeviceServiceError(
        'not_pitrig',
        t('device.protocolParsers.theDeviceReturnedMalformedFieldname', { fieldName: fieldName })
      )
    }
    fields.set(entry.slice(0, separator), entry.slice(separator + 1))
  }
  return fields
}

export function isBooleanField(value: string | undefined): boolean {
  return value === '0' || value === '1'
}

interface AssetStatusLimits {
  prefix: string
  label: string
  countField: string
  formatVersion: number
  minimumFormatVersion?: number
}

interface AssetStatus {
  storageAvailable: boolean
  packageAvailable: boolean
  rebootRequired: boolean
  formatVersion: number
  count: number
  packageSize: number
  entries: string | undefined
  crc: string | undefined
}

export function parseAssetStatus(line: string, limits: AssetStatusLimits): AssetStatus {
  const fields = parseFields(line, limits.prefix, limits.label)
  const formatVersion = Number(fields.get('format'))
  const count = Number(fields.get(limits.countField))
  const packageSize = Number(fields.get('size'))
  const packageAvailable = fields.get('package') === '1'
  if (
    !isBooleanField(fields.get('storage')) ||
    !isBooleanField(fields.get('package')) ||
    !isBooleanField(fields.get('reboot_required')) ||
    !Number.isSafeInteger(formatVersion) || formatVersion < 0 ||
    formatVersion > 0xffff ||
    !Number.isSafeInteger(count) || count < 0 ||
    !Number.isSafeInteger(packageSize) || packageSize < 0 ||
    (packageAvailable
      ? formatVersion < (limits.minimumFormatVersion ?? limits.formatVersion) ||
        packageSize < 4096
      : formatVersion !== 0 || count !== 0 || packageSize !== 0)
  ) {
    throw new DeviceServiceError(
      'not_pitrig',
      t('device.protocolParsers.theDeviceReturnedMalformedLabel', { label: limits.label })
    )
  }
  return {
    storageAvailable: fields.get('storage') === '1',
    packageAvailable,
    rebootRequired: fields.get('reboot_required') === '1',
    formatVersion,
    count,
    packageSize,
    entries: fields.get('entries'),
    crc: fields.get('crc')
  }
}

const BOOT_ID = /^[0-9a-f]{8}$/
const CHIP_ID = /^[0-9A-F]{12}$/

export function parseDeviceInfo(line: string): DeviceInfo {
  const fields = parseFields(line, `${CONTROL_PREFIX}OK:INFO:`, t('device.protocolParsers.infoData'))
  const board = fields.get('board') as PitrigBoardId | undefined
  const schemaVersion = Number(fields.get('schema'))
  if (!Number.isInteger(schemaVersion) || schemaVersion <= 0) {
    throw new DeviceServiceError(
      'not_pitrig',
      t('device.protocolParsers.unsupportedConfigurationSchemaSchema', {
        schema: fields.get('schema') ?? 'unknown'
      })
    )
  }
  const firmwareVersion = fields.get('firmware')
  if (!board || !firmwareVersion || !isBooleanField(fields.get('storage'))) {
    throw new DeviceServiceError('not_pitrig', t('device.protocolParsers.theDeviceReturnedMalformedInfo'))
  }
  if (!PITRIG_BOARD_IDS.includes(board)) {
    throw new DeviceServiceError(
      'unknown_board',
      t('firmware.firmwarePackage.unsupportedPitrigBoardBoard', { board })
    )
  }
  const documents = {} as Record<ConfigurationDocumentId, ConfigurationDocumentState>
  for (const document of CONFIGURATION_DOCUMENT_IDS) {
    documents[document] = parseDocumentState(fields.get(document))
  }
  const health = parseDeviceHealth(fields)
  const keyCount = Number(fields.get('keys'))
  const psramFree = byteCount(fields, 'psram_free')
  const psramLargest = byteCount(fields, 'psram_largest')
  const fontMemory = byteCount(fields, 'font_memory')
  const imageMemory = byteCount(fields, 'image_memory')
  const bootId = fields.get('boot')
  const chipId = fields.get('id')
  return {
    boardId: board,
    firmwareVersion,
    schemaVersion,
    display: BOARD_PROFILES[board].display,
    documents,
    storageAvailable: fields.get('storage') === '1',
    ...(health ? { health } : {}),
    ...(fields.has('keys') && Number.isInteger(keyCount) && keyCount >= 0 ? { keyCount } : {}),
    ...(psramFree !== undefined ? { psramFree } : {}),
    ...(psramLargest !== undefined ? { psramLargest } : {}),
    ...(fontMemory !== undefined ? { fontMemory } : {}),
    ...(imageMemory !== undefined ? { imageMemory } : {}),
    ...(bootId !== undefined && BOOT_ID.test(bootId) ? { bootId } : {}),
    ...(chipId !== undefined && CHIP_ID.test(chipId) ? { chipId } : {})
  }
}

function byteCount(fields: ReadonlyMap<string, string>, key: string): number | undefined {
  const value = fields.get(key)
  if (value === undefined) return undefined
  const count = Number(value)
  return value !== '' && Number.isSafeInteger(count) && count >= 0 ? count : undefined
}

const RESET_CAUSES: readonly DeviceResetCause[] = [
  'power_on',
  'software',
  'panic',
  'task_watchdog',
  'brownout',
  'other'
]

const STARTUP_PHASES: readonly DeviceStartupPhase[] = [
  'none',
  'configuration',
  'link',
  'display',
  'assets',
  'composition',
  'complete'
]

function parseDeviceHealth(fields: Map<string, string>): DeviceHealth | undefined {
  const safeMode = fields.get('safe_mode')
  if (safeMode === undefined) return undefined
  const bootFailures = Number(fields.get('boot_failures'))
  const resetCause = fields.get('reset_reason')
  const lastPhase = fields.get('last_phase')
  if (
    !isBooleanField(safeMode) ||
    !Number.isSafeInteger(bootFailures) ||
    bootFailures < 0 ||
    bootFailures > 255 ||
    !isValueToken(resetCause) ||
    !isValueToken(lastPhase)
  ) {
    throw new DeviceServiceError('not_pitrig', t('device.protocolParsers.theDeviceReturnedMalformedInfo'))
  }
  return {
    safeMode: safeMode === '1',
    bootFailures,
    resetCause: knownOrOther(RESET_CAUSES, resetCause),
    lastPhase: knownOrOther(STARTUP_PHASES, lastPhase)
  }
}

const VALUE_TOKEN = /^[a-z][a-z0-9_]*$/

function isValueToken(value: string | undefined): value is string {
  return value !== undefined && VALUE_TOKEN.test(value)
}

function knownOrOther<T extends string>(known: readonly T[], value: string): T | 'other' {
  return known.includes(value as T) ? (value as T) : 'other'
}

const DOCUMENT_OUTCOMES: readonly ConfigurationDocumentOutcome[] = [
  'absent',
  'malformed_record',
  'unsupported_schema',
  'corrupt_payload',
  'rejected',
  'valid'
]

function parseDocumentState(value: string | undefined): ConfigurationDocumentState {
  const separator = value?.indexOf(':') ?? -1
  const outcome = separator > 0 ? value!.slice(0, separator) : undefined
  const generation = separator > 0 ? Number(value!.slice(separator + 1)) : Number.NaN
  if (!isValueToken(outcome) || !Number.isSafeInteger(generation) || generation < 0) {
    throw new DeviceServiceError('not_pitrig', t('device.protocolParsers.theDeviceReturnedMalformedInfo'))
  }
  const known = knownOrOther(DOCUMENT_OUTCOMES, outcome)
  return known === 'other' ? { outcome: known, generation, reported: outcome } : { outcome: known, generation }
}
