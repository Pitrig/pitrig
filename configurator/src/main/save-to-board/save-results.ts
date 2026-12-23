import type { AssetError } from '../../shared/asset-upload'
import type { SaveToBoardError, SaveToBoardResult } from '../../shared/save-to-board'
import type { PackageWatch } from './lost-package'

export type RestartOutcome =
  | { ok: true }
  | { ok: false; rebooted: boolean; error: SaveToBoardResult }

export type SaveStep<T> = { ok: true; value: T } | { ok: false; result: SaveToBoardResult }

export function saveFailure(code: SaveToBoardError['code'], message: string): SaveToBoardResult {
  return { ok: false, error: { code, message } }
}

export function stepFailure<T>(code: SaveToBoardError['code'], message: string): SaveStep<T> {
  return { ok: false, result: saveFailure(code, message) }
}

export function uploadFailure<T>(
  code: 'font_upload_failed' | 'image_upload_failed',
  error: AssetError,
  watch: PackageWatch
): SaveStep<T> {
  const lostAssets = watch.lost(error)
  return {
    ok: false,
    result: {
      ok: false,
      error: {
        code: error.code === 'cancelled' ? 'cancelled' : code,
        message: error.message,
        ...(lostAssets ? { lostAssets } : {})
      }
    }
  }
}

export function withMessage(result: SaveToBoardResult, message: string): SaveToBoardResult {
  return result.ok ? result : { ok: false, error: { ...result.error, message } }
}

export function messageOf(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}
