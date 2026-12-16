import { ipcMain } from 'electron'

import { registerBenchHandlers } from './register-bench-handlers'
import { broadcastToWindows } from '@main/ipc/broadcast'
import { invalidConfigurationRequest, isJsonDocumentRequest } from '@main/ipc/request-guards'
import {
  BENCH_SAMPLE_CHANNEL,
  BENCH_STATUS_CHANGED_CHANNEL,
  type BenchSample,
  type BenchStatus
} from '@debug-shared/bench'
import {
  CONTROL_COMMAND_CHANNEL,
  DEBUG_DOCUMENT_RESET_CHANNEL,
  DEBUG_DOCUMENT_SAVE_CHANNEL
} from '@debug-shared/debug-channels'
import type { DocumentResetRequest } from '@debug-shared/debug-ipc'
import {
  MAXIMUM_CONTROL_COMMAND_LENGTH,
  controlCommandRefusal,
  type ControlCommandRequest,
  type ControlCommandResult
} from '@debug-shared/control-command'
import { isConfigurationDocumentId } from '@shared/configuration-documents'
import type { BenchService } from '../bench/bench-service'
import type { DeviceService } from '@main/device/device-service'

export function registerDebugHandlers(
  deviceService: DeviceService,
  benchService: BenchService
): void {
  registerBenchHandlers(benchService)
  ipcMain.handle(CONTROL_COMMAND_CHANNEL, (_event, request: unknown) =>
    sendControlCommand(deviceService, request)
  )
  ipcMain.handle(DEBUG_DOCUMENT_SAVE_CHANNEL, (_event, request: unknown) => {
    if (!isJsonDocumentRequest(request)) return invalidConfigurationRequest()
    return deviceService.saveConfiguration(request.json, request.documents)
  })
  ipcMain.handle(DEBUG_DOCUMENT_RESET_CHANNEL, (_event, request: unknown) => {
    if (!isDocumentResetRequest(request)) return invalidConfigurationRequest()
    return deviceService.resetConfiguration(request.document)
  })
}

async function sendControlCommand(
  deviceService: DeviceService,
  request: unknown
): Promise<ControlCommandResult> {
  if (!isControlCommandRequest(request)) {
    return {
      ok: false,
      error: { code: 'invalid_request', message: 'Invalid control command request.' }
    }
  }
  const refusal = controlCommandRefusal(request.command)
  if (refusal) return { ok: false, error: { code: 'invalid_request', message: refusal } }
  const result = await deviceService.sendCommandLine(request.command.trim())
  if (result === undefined) return { ok: true, value: { lines: [] } }
  return result.ok ? { ok: true, value: { lines: result.value } } : result
}

function isControlCommandRequest(value: unknown): value is ControlCommandRequest {
  if (!value || typeof value !== 'object') return false
  const command = (value as Partial<ControlCommandRequest>).command
  return typeof command === 'string' && command.length <= MAXIMUM_CONTROL_COMMAND_LENGTH
}

function isDocumentResetRequest(value: unknown): value is DocumentResetRequest {
  if (!value || typeof value !== 'object') return false
  const document = (value as Partial<DocumentResetRequest>).document
  return typeof document === 'string' && isConfigurationDocumentId(document)
}

export function broadcastBenchStatus(status: BenchStatus): void {
  broadcastToWindows(BENCH_STATUS_CHANGED_CHANNEL, status)
}

export function broadcastBenchSample(sample: BenchSample): void {
  broadcastToWindows(BENCH_SAMPLE_CHANNEL, sample)
}
