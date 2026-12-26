import type { SerialPort } from 'serialport'

import type { AssetUploadProgress } from '../../../shared/asset-upload'
import { describeDeviceError } from '../../../shared/device-error-message'
import { crc32 } from './asset-crc'
import { exchangeLines } from '../serial/line-exchange'
import { answers, errorToken, isBusyToken } from '../serial/serial-request'
import { DeviceServiceError } from '../device-errors'
import { t } from '@shared/ui-text'
import { kilobytes } from '@shared/byte-size'
import { CONTROL_PREFIX } from '@shared/control-protocol'

const FRAME_MAGIC = Buffer.from('SCF1', 'ascii')
const FRAME_HEADER_SIZE = 14
const MAXIMUM_CHUNK_SIZE = 4096
const BEGIN_TIMEOUT_MS = 30_000
const FRAME_TIMEOUT_MS = 5_000
const RESPONSE_BUFFER_LIMIT = 8192
const BEGIN_BUSY_WINDOW_MS = 15_000
const BEGIN_RETRY_INITIAL_MS = 500
const BEGIN_RETRY_MAXIMUM_MS = 2_000

class DeviceRejectedUploadError extends DeviceServiceError {
  constructor(readonly token: string) {
    super('board_refused', describeDeviceError(token), token)
  }
}

export class UploadNotStartedError extends Error {}

export interface AssetNamespace {
  command: string
  label: string
}

interface UploadCallbacks {
  onProgress: (progress: AssetUploadProgress) => void
  onTransmit?: (data: string, encoding: 'utf8' | 'hex') => void
}

function isBusyRefusal(begin: Buffer, error: unknown): error is DeviceRejectedUploadError {
  return error instanceof DeviceRejectedUploadError && isBusyToken(begin.toString('utf8'), error.token)
}

function stayedBusy(begin: Buffer, token: string): DeviceServiceError {
  const request = begin.toString('utf8').trim().split(':').slice(0, 2).join(':')
  return new DeviceServiceError(
    'board_busy',
    t('device.serialRequest.theBoardStayedBusy', { request }),
    token
  )
}

async function pause(milliseconds: number, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted()
  await new Promise<void>((resolve) => setTimeout(resolve, milliseconds))
  signal.throwIfAborted()
}

export async function uploadAssetPackage(
  port: SerialPort,
  namespace: AssetNamespace,
  packageBytes: Uint8Array,
  callbacks: UploadCallbacks,
  signal: AbortSignal
): Promise<void> {
  let sessionStarted = false
  let beginMayBeActive = false
  let sequence = 0
  try {
    signal.throwIfAborted()
    callbacks.onProgress({
      stage: 'erasing',
      completed: 0,
      total: packageBytes.byteLength,
      message: t('device.assetUpload.preparingLabelStorage', { label: namespace.label })
    })
    const begin = Buffer.from(
      `\n${CONTROL_PREFIX}${namespace.command}:BEGIN:size=${packageBytes.byteLength}\n`,
      'utf8'
    )
    const ready = `${CONTROL_PREFIX}OK:${namespace.command}:READY:max_chunk=${MAXIMUM_CHUNK_SIZE}`
    const busyDeadline = Date.now() + BEGIN_BUSY_WINDOW_MS
    let retryMs = BEGIN_RETRY_INITIAL_MS
    for (;;) {
      beginMayBeActive = true
      try {
        await exchangeLine(port, namespace, begin, ready, BEGIN_TIMEOUT_MS, callbacks, signal)
        break
      } catch (error) {
        if (!isBusyRefusal(begin, error)) throw error
        beginMayBeActive = false
        if (Date.now() >= busyDeadline) throw stayedBusy(begin, error.token)
        await pause(retryMs, signal)
        retryMs = Math.min(retryMs * 2, BEGIN_RETRY_MAXIMUM_MS)
      }
    }
    beginMayBeActive = false
    sessionStarted = true

    let received = 0
    while (received < packageBytes.byteLength) {
      signal.throwIfAborted()
      const payload = packageBytes.subarray(
        received,
        Math.min(received + MAXIMUM_CHUNK_SIZE, packageBytes.byteLength)
      )
      const response = await exchangeLine(
        port,
        namespace,
        createFrame(1, sequence, payload),
        `${CONTROL_PREFIX}OK:${namespace.command}:ACK:`,
        sequence === 0 ? BEGIN_TIMEOUT_MS : FRAME_TIMEOUT_MS,
        callbacks,
        signal
      )
      const ack = parseAck(namespace, response)
      const nextReceived = received + payload.byteLength
      if (ack.sequence !== sequence || ack.received !== nextReceived) {
        throw new Error(t('device.assetUpload.theDeviceReturnedAnInvalid', { label: namespace.label }))
      }
      received = nextReceived
      callbacks.onProgress({
        stage: 'uploading',
        completed: received,
        total: packageBytes.byteLength,
        message: t('device.assetUpload.uploadedReceivedOfTotal', { received: kilobytes(received), total: kilobytes(packageBytes.byteLength) })
      })
      ++sequence
    }

    callbacks.onProgress({
      stage: 'committing',
      completed: packageBytes.byteLength,
      total: packageBytes.byteLength,
      message: t('device.assetUpload.validatingAndCommittingTheLabel', { label: namespace.label })
    })
    await exchangeLine(
      port,
      namespace,
      createFrame(2, sequence),
      `${CONTROL_PREFIX}OK:${namespace.command}:COMMITTED:reboot_required=1`,
      FRAME_TIMEOUT_MS,
      callbacks,
      signal
    )
    sessionStarted = false
  } catch (error) {
    if (!sessionStarted && !beginMayBeActive) {
      throw new UploadNotStartedError(undefined, { cause: error })
    }
    if (port.isOpen && !(error instanceof DeviceRejectedUploadError)) {
      await cancelSession(port, namespace, sequence, callbacks)
    }
    throw error
  }
}

function createFrame(
  type: 1 | 2 | 3,
  sequence: number,
  payload: Uint8Array<ArrayBufferLike> = new Uint8Array()
): Buffer {
  const frame = Buffer.alloc(FRAME_HEADER_SIZE + payload.byteLength + 4)
  FRAME_MAGIC.copy(frame, 0)
  frame.writeUInt8(type, 4)
  frame.writeUInt8(0, 5)
  frame.writeUInt32LE(sequence, 6)
  frame.writeUInt16LE(payload.byteLength, 10)
  frame.writeUInt16LE(0, 12)
  frame.set(payload, FRAME_HEADER_SIZE)
  frame.writeUInt32LE(crc32(frame.subarray(0, -4)), frame.byteLength - 4)
  return frame
}

async function cancelSession(
  port: SerialPort,
  namespace: AssetNamespace,
  sequence: number,
  callbacks: UploadCallbacks
): Promise<void> {
  try {
    await exchangeLine(
      port,
      namespace,
      createFrame(3, sequence),
      `${CONTROL_PREFIX}OK:${namespace.command}:CANCELLED`,
      FRAME_TIMEOUT_MS,
      callbacks,
      new AbortController().signal
    )
  } catch {
  }
}

function exchangeLine(
  port: SerialPort,
  namespace: AssetNamespace,
  request: Buffer,
  responsePrefix: string,
  timeoutMs: number,
  callbacks: UploadCallbacks,
  signal: AbortSignal
): Promise<string> {
  return exchangeLines<string>(port, {
    timeoutMs,
    bufferLimit: RESPONSE_BUFFER_LIMIT,
    signal,
    consume: (lines) => {
      const response = lines.find((line) => line.startsWith(responsePrefix))
      if (response) return { value: response }
      const asked = `${CONTROL_PREFIX}${namespace.command}:`
      for (const line of lines) {
        const token = errorToken(line)
        if (token !== undefined && answers(asked, token)) {
          return { error: new DeviceRejectedUploadError(token) }
        }
      }
      return undefined
    },
    onTimeout: () => ({
      error: new DeviceServiceError(
        'no_answer',
        t('device.assetUpload.theDeviceDidNotAnswer', { responsePrefix })
      )
    }),
    onClose: () =>
      new DeviceServiceError('serial_error', t('device.assetUpload.theSerialPortClosedDuring')),
    onAbort: () => new DeviceServiceError('cancelled', t('device.assetUpload.theUploadWasCancelled')),
    send: ({ fail, arm }) => {
      arm()
      port.write(request, (error) => {
        if (error) {
          fail(new DeviceServiceError('serial_error', error.message))
          return
        }
        if (callbacks.onTransmit) {
          const utf8 = request[0] !== FRAME_MAGIC[0]
          callbacks.onTransmit(
            utf8 ? request.toString('utf8') : request.toString('hex'),
            utf8 ? 'utf8' : 'hex'
          )
        }
        port.drain((drainError) => {
          if (drainError) fail(new DeviceServiceError('serial_error', drainError.message))
        })
      })
    }
  })
}

function parseAck(
  namespace: AssetNamespace,
  line: string
): { sequence: number; received: number } {
  const match = new RegExp(
    `^${CONTROL_PREFIX}OK:${namespace.command}:ACK:sequence=(\\d+),received=(\\d+)$`
  ).exec(line)
  if (!match) {
    throw new Error(t('device.assetUpload.theDeviceReturnedAMalformed', { label: namespace.label }))
  }
  const sequence = Number(match[1])
  const received = Number(match[2])
  if (!Number.isSafeInteger(sequence) || !Number.isSafeInteger(received)) {
    throw new Error(t('device.assetUpload.theDeviceReturnedAnInvalid2', { label: namespace.label }))
  }
  return { sequence, received }
}
