import type {
  DeviceBoardChoice,
  DeviceError,
  DeviceErrorCode,
  DeviceResult
} from '../../shared/device'
import { t } from '@shared/ui-text'

export class DeviceServiceError extends Error {
  constructor(
    readonly code: DeviceErrorCode,
    message: string,
    readonly token?: string,
    readonly boards?: DeviceBoardChoice[],
    readonly port?: string
  ) {
    super(message)
  }
}

export function success<T>(value: T): DeviceResult<T> {
  return { ok: true, value }
}

export function failure<T>(error: DeviceError): DeviceResult<T> {
  return { ok: false, error }
}

export function toPortError(error: unknown, port: string): DeviceError {
  const deviceError = toDeviceError(error)
  if (deviceError.code !== 'port_busy') return deviceError
  return { ...deviceError, port, message: t('device.deviceScan.portInUse', { port }) }
}

export function toDeviceError(error: unknown): DeviceError {
  if (error instanceof DeviceServiceError) {
    return {
      code: error.code,
      message: error.message,
      ...(error.token === undefined ? {} : { token: error.token }),
      ...(error.boards === undefined ? {} : { boards: error.boards }),
      ...(error.port === undefined ? {} : { port: error.port })
    }
  }

  const message = error instanceof Error ? error.message : t('common.unknownError')
  const normalized = message.toLowerCase()
  if (normalized.includes('resource busy') || normalized.includes('cannot lock')) {
    return {
      code: 'port_busy',
      message:
        t('device.deviceErrors.theSerialPortIsBusy')
    }
  }
  if (normalized.includes('access denied') && process.platform === 'win32') {
    return { code: 'port_busy', message: t('device.deviceErrors.theSerialPortIsBusy') }
  }
  if (normalized.includes('permission denied') || normalized.includes('access denied')) {
    return {
      code: 'permission_denied',
      message: t('device.deviceErrors.permissionToOpenTheSerial')
    }
  }
  if (normalized.includes('no such file') || normalized.includes('cannot find')) {
    return { code: 'port_missing', message: t('device.deviceErrors.theSerialPortIsNo') }
  }
  return { code: 'serial_error', message }
}
