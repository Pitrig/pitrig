import type { ConfigurationDocumentId } from './configuration-schema'
import { t } from './ui-text'

export const SAVE_TO_BOARD_CHANNEL = 'save:to-board' as const
export const SAVE_PROGRESS_CHANNEL = 'save:progress' as const

type SaveStage =
  | 'checking'
  | 'preparing'
  | 'building'
  | 'uploading'
  | 'saving'
  | 'applying'
  | 'rebooting'
  | 'reconnecting'
  | 'completed'

export interface SaveProgress {
  stage: SaveStage
  completed: number
  total: number
  message: string
}

export interface SaveToBoardRequest {
  json: string
  documents?: ConfigurationDocumentId[]
}

interface SaveToBoardValue {
  configuration: unknown
  documents: ConfigurationDocumentId[]
  fontsUploaded: boolean
  imagesUploaded: boolean
  imagesKept?: string[]
  restarted: boolean
  reconnectFailed?: boolean
  applyFailed?: string
}

interface UnresolvedFontsError {
  code: 'fonts_unresolved'
  message: string
  families: string[]
}

export interface LostAssets {
  kind: 'fonts' | 'images'
  certain: boolean
}

export interface SaveToBoardError {
  code:
    | 'invalid_configuration'
    | 'busy'
    | 'cancelled'
    | 'device_error'
    | 'font_upload_failed'
    | 'image_upload_failed'
    | 'images_unavailable'
    | 'assets_too_large'
    | 'firmware_behind'
    | 'board_newer'
  message: string
  lostAssets?: LostAssets
}

export type SaveToBoardResult =
  | { ok: true; value: SaveToBoardValue }
  | { ok: false; error: SaveToBoardError | UnresolvedFontsError }

export function isUnresolvedFonts(
  error: SaveToBoardError | UnresolvedFontsError
): error is UnresolvedFontsError {
  return error.code === 'fonts_unresolved'
}

export function lostAssetsText({ lostAssets }: SaveToBoardError): string | undefined {
  if (!lostAssets) return undefined
  if (lostAssets.kind === 'fonts') {
    return lostAssets.certain ? t('save.lostAssets.fonts') : t('save.lostAssets.fontsMaybe')
  }
  return lostAssets.certain ? t('save.lostAssets.images') : t('save.lostAssets.imagesMaybe')
}
