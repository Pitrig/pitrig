type AssetUploadStage =
  | 'reading'
  | 'building'
  | 'erasing'
  | 'uploading'
  | 'committing'
  | 'completed'
  | 'cancelled'
  | 'error'

export interface AssetUploadProgress {
  stage: AssetUploadStage
  completed: number
  total: number
  message: string
}

export type AssetErrorCode =
  | 'board_busy'
  | 'busy'
  | 'cancelled'
  | 'device_error'
  | 'invalid_request'
  | 'no_answer'
  | 'package_too_large'
  | 'serial_error'
  | 'source_missing'
  | 'source_unreadable'
  | 'unsupported_firmware'

export interface AssetError {
  code: AssetErrorCode
  message: string
}

export type AssetResult<T> = { ok: true; value: T } | { ok: false; error: AssetError }
