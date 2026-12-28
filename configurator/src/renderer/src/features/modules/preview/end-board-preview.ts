import { useConnectionStore } from '@/features/device/connection-store'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { formatConfiguration } from '@/features/device/draft/draft-text'
import { recordRunningConfiguration } from '@/features/device/save/use-live-apply'
import { useModulesStore } from '../modules-store'

export async function endBoardPreview(): Promise<void> {
  const { preview, previewReachesBoard, clearPreview } = useModulesStore.getState()
  if (preview.length === 0) return
  clearPreview()
  const { board } = useConnectionStore.getState()
  const { draft, runningConfiguration } = useDraftStore.getState()
  if (!draft || !previewReachesBoard) return
  const answer = await window.pitrig
    .applyDeviceConfiguration({ json: formatConfiguration(draft), documents: ['modules'] })
    .catch(() => undefined)
  if (useConnectionStore.getState().board !== board) return
  recordRunningConfiguration(answer?.ok && runningConfiguration ? draft : undefined, ['modules'])
}
