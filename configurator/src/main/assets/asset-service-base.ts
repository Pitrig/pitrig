import type { BrowserWindow, OpenDialogOptions } from 'electron'

import type { AssetError, AssetErrorCode, AssetResult } from '@shared/asset-upload'
import { chooseFile } from './choose-file'
import type { DeviceService } from '../device/device-service'
import { DeviceServiceError, toDeviceError } from '../device/device-errors'

export interface SourceRecord {
  id: string
  name: string
  path: string
}

export interface AssetKind {
  readonly sessionKey: 'fontAssets' | 'imageAssets' | 'firmware'
  readonly dialogTitle: string
  readonly dialogButton: string
  readonly filters: OpenDialogOptions['filters']
  readonly extensions: readonly string[]
  readonly wrongExtension: string
  readonly unsupported: string
  readonly storageUnavailable: string
  readonly rebootRequired: string
}

export function success<T>(value: T): AssetResult<T> {
  return { ok: true, value }
}

export function failure<T>(code: AssetError['code'], message: string): AssetResult<T> {
  return { ok: false, error: { code, message } }
}

export class PackageTooLargeError extends Error {}

const LINK_OUTCOMES: readonly AssetErrorCode[] = ['busy', 'board_busy', 'no_answer', 'serial_error']

export function uploadErrorCode(error: unknown): AssetErrorCode {
  if (!(error instanceof DeviceServiceError)) return 'device_error'
  const { code } = toDeviceError(error)
  return LINK_OUTCOMES.find((outcome) => outcome === code) ?? 'device_error'
}

export abstract class AssetServiceBase {
  protected readonly sources = new Map<string, SourceRecord>()
  private readonly operations = new Set<AbortController>()

  protected constructor(
    protected readonly deviceService: DeviceService,
    protected readonly kind: AssetKind
  ) {}

  protected async chooseSource(
    owner?: BrowserWindow
  ): Promise<AssetResult<SourceRecord | null>> {
    const outcome = await chooseFile(
      {
        title: this.kind.dialogTitle,
        buttonLabel: this.kind.dialogButton,
        filters: this.kind.filters,
        extensions: this.kind.extensions
      },
      owner
    )
    if (outcome.kind === 'cancelled') return success(null)
    if (outcome.kind === 'wrong_extension') {
      return failure('invalid_request', this.kind.wrongExtension)
    }
    return success(outcome.file)
  }

  protected preflight(): AssetResult<void> | undefined {
    const state = this.deviceService.getState().session?.[this.kind.sessionKey]
    if (!state) return failure('unsupported_firmware', this.kind.unsupported)
    if (!state.storageAvailable) {
      return failure('device_error', this.kind.storageUnavailable)
    }
    if (state.rebootRequired) {
      return failure('device_error', this.kind.rebootRequired)
    }
    return undefined
  }

  cancel(): AssetResult<void> {
    for (const operation of this.operations) operation.abort()
    return success(undefined)
  }

  protected begin(): AbortController {
    const operation = new AbortController()
    this.operations.add(operation)
    return operation
  }

  protected release(operation: AbortController): void {
    this.operations.delete(operation)
  }
}
