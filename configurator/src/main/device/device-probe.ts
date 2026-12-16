import type { SerialPort } from 'serialport'

import {
  BOARD_PROFILES,
  type DeviceErrorCode,
  type DeviceInfo,
  type DeviceSession,
  type PitrigBoardId
} from '@shared/device'
import type { SessionDisplayPanel } from '@shared/display-panel'
import type { SessionDisplayRotation } from '@shared/display-rotation'
import { DeviceServiceError } from './device-errors'
import { parseFirmwareUpdateInfo, parseFontAssetInfo, parseImageAssetInfo } from './protocol/asset-info-parsers'
import { parseDeviceInfo, parseDisplayPanel, parseDisplayRotation } from './protocol/protocol-parsers'
import { requestResponse, type TrafficCallback } from './serial/serial-request'
import { readConfiguration } from './protocol/pitrig-protocol'
import { CONTROL_PREFIX } from '@shared/control-protocol'

const PROBE_TIMEOUT_MS = 1_000
const STARTUP_BUSY_MS = 12_000
const INFO_REQUEST = `\n${CONTROL_PREFIX}INFO\n`
const IMAGE_INFO_REQUEST = `${CONTROL_PREFIX}IMAGE:INFO\n`
const FONT_INFO_REQUEST = `${CONTROL_PREFIX}FONT:INFO\n`
const FIRMWARE_INFO_REQUEST = `${CONTROL_PREFIX}FW:INFO\n`
const PANEL_REQUEST = `${CONTROL_PREFIX}PANEL\n`
const ROTATION_REQUEST = `${CONTROL_PREFIX}ROTATION\n`
const LINK_ERRORS: readonly DeviceErrorCode[] = [
  'no_answer',
  'permission_denied',
  'port_busy',
  'port_missing',
  'serial_error'
]

export async function identifyPitrig(
  port: SerialPort,
  onTraffic: TrafficCallback
): Promise<DeviceInfo> {
  const infoLine = await requestResponse(
    port,
    INFO_REQUEST,
    `${CONTROL_PREFIX}OK:INFO:`,
    PROBE_TIMEOUT_MS,
    onTraffic
  )
  return parseDeviceInfo(infoLine)
}

export async function probePitrig(
  port: SerialPort,
  onTraffic: TrafficCallback
): Promise<DeviceSession> {
  const info = await identifyPitrig(port, onTraffic)
  const stored = await readConfiguration(port, info.boardId, onTraffic, 'not_pitrig')
  const assets = await probeAssets(port, onTraffic)
  const firmware = await probeCapability(
    port,
    FIRMWARE_INFO_REQUEST,
    `${CONTROL_PREFIX}OK:FW:INFO:`,
    parseFirmwareUpdateInfo,
    onTraffic
  )
  const displayPanel = await probeDisplayPanel(port, info.boardId, onTraffic)
  const displayRotation = await probeDisplayRotation(port, info.boardId, onTraffic)
  return {
    info,
    ...stored,
    ...assets,
    ...(firmware ? { firmware } : {}),
    ...(displayPanel === undefined ? {} : { displayPanel }),
    ...(displayRotation === undefined ? {} : { displayRotation })
  }
}

export async function probeAssets(
  port: SerialPort,
  onTraffic: TrafficCallback,
  busyMs = STARTUP_BUSY_MS
): Promise<Pick<DeviceSession, 'fontAssets' | 'imageAssets'>> {
  const fontAssets = await probeCapability(
    port,
    FONT_INFO_REQUEST,
    `${CONTROL_PREFIX}OK:FONT:INFO:`,
    parseFontAssetInfo,
    onTraffic,
    busyMs
  )
  const imageAssets = await probeCapability(
    port,
    IMAGE_INFO_REQUEST,
    `${CONTROL_PREFIX}OK:IMAGE:INFO:`,
    parseImageAssetInfo,
    onTraffic,
    busyMs
  )
  return {
    ...(fontAssets ? { fontAssets } : {}),
    ...(imageAssets ? { imageAssets } : {})
  }
}

async function probeDisplayPanel(
  port: SerialPort,
  board: PitrigBoardId,
  onTraffic: TrafficCallback
): Promise<SessionDisplayPanel | undefined> {
  const panels = BOARD_PROFILES[board].displayPanels
  if (!panels) return undefined
  try {
    const line = await requestResponse(
      port,
      PANEL_REQUEST,
      `${CONTROL_PREFIX}OK:PANEL:`,
      PROBE_TIMEOUT_MS,
      onTraffic,
      'not_pitrig',
      STARTUP_BUSY_MS
    )
    return parseDisplayPanel(line, panels.length)
  } catch (error) {
    if (isUnknownCommand(error)) return 'unsupported'
    if (error instanceof DeviceServiceError && !LINK_ERRORS.includes(error.code)) return undefined
    throw error
  }
}

async function probeDisplayRotation(
  port: SerialPort,
  board: PitrigBoardId,
  onTraffic: TrafficCallback
): Promise<SessionDisplayRotation | undefined> {
  if (!BOARD_PROFILES[board].display) return undefined
  try {
    const line = await requestResponse(
      port,
      ROTATION_REQUEST,
      `${CONTROL_PREFIX}OK:ROTATION:`,
      PROBE_TIMEOUT_MS,
      onTraffic,
      'not_pitrig',
      STARTUP_BUSY_MS
    )
    return parseDisplayRotation(line)
  } catch (error) {
    if (isUnknownCommand(error)) return 'unsupported'
    if (error instanceof DeviceServiceError && !LINK_ERRORS.includes(error.code)) return undefined
    throw error
  }
}

async function probeCapability<T>(
  port: SerialPort,
  request: string,
  responsePrefix: string,
  parse: (line: string) => T,
  onTraffic: TrafficCallback,
  busyMs = STARTUP_BUSY_MS
): Promise<T | undefined> {
  try {
    const line = await requestResponse(
      port,
      request,
      responsePrefix,
      PROBE_TIMEOUT_MS,
      onTraffic,
      'not_pitrig',
      busyMs
    )
    return parse(line)
  } catch (error) {
    if (isUnknownCommand(error)) {
      return undefined
    }
    throw error
  }
}

function isUnknownCommand(error: unknown): boolean {
  if (!(error instanceof DeviceServiceError) || error.token === undefined) {
    return false
  }
  return error.token.slice(error.token.lastIndexOf(':') + 1) === 'unknown_command'
}
