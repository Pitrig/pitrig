import type { AssetError, AssetUploadProgress } from '../../shared/asset-upload'
import type { DeviceSession } from '../../shared/device'
import type { LostAssets } from '../../shared/save-to-board'

const HELD_IN = { fonts: 'fontAssets', images: 'imageAssets' } as const

const UPLOAD_STAGES: AssetUploadProgress['stage'][] = ['erasing', 'uploading', 'committing']

export interface PackageWatch {
  onProgress: (progress: AssetUploadProgress) => void
  lost: (error: AssetError) => LostAssets | undefined
}

export function watchPackage(
  kind: LostAssets['kind'],
  currentSession: () => DeviceSession | undefined,
  report: (progress: AssetUploadProgress) => void
): PackageWatch {
  const held = (): boolean | undefined => currentSession()?.[HELD_IN[kind]]?.packageAvailable
  const heldBefore = held() === true
  let stage: AssetUploadProgress['stage'] | undefined
  return {
    onProgress: (progress) => {
      if (UPLOAD_STAGES.includes(progress.stage)) stage = progress.stage
      report(progress)
    },
    lost: (error) => {
      const heldNow = held()
      if (!heldBefore || !stage || heldNow || error.code === 'board_busy') return undefined
      const boardProvedIt =
        stage === 'uploading' || (stage === 'committing' && error.code === 'device_error')
      return { kind, certain: heldNow === false && boardProvedIt }
    }
  }
}
