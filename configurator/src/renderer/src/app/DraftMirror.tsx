import { useBoardSync, useBoardSyncStore } from '@/features/device/save/board-sync-store'
import { useDraftState } from '@/features/device/draft/draft-state'
import { reportLiveApply } from '@/features/device/save/live-apply-store'
import { useSaveToBoardStore } from '@/features/device/save/save-to-board-store'
import { useLiveApply } from '@/features/device/save/use-live-apply'
import { useConnectionStore } from '@/features/device/connection-store'
import { useBoardUpdateStore } from '@/features/firmware-update/board-update-store'
import { useBoardPreview } from '@/features/modules/preview/use-board-preview'
import { useModulesStore } from '@/features/modules/modules-store'
import { useTelemetryInterest } from '@/features/telemetry/telemetry-interest'
import { useUpdateAllStore } from '@/features/updates/update-all-store'

export function DraftMirror(): null {
  const saving = useSaveToBoardStore((state) => state.running)
  const updating = useBoardUpdateStore((state) => state.running)
  const updatingAll = useUpdateAllStore((state) => state.running)
  const syncQuestion = useBoardSyncStore((state) => state.question)
  const activity = useConnectionStore((state) => state.activity)
  const newerBoard = useConnectionStore((state) => (state.session?.newerDocuments.length ?? 0) > 0)
  const { liveApplyAllowed, dirtyDocuments } = useDraftState()
  const layerPreview = useModulesStore((state) => state.preview)

  useTelemetryInterest()
  useBoardSync(dirtyDocuments, {
    saving: saving || activity === 'save',
    updating: updating || activity === 'update',
    unreadable: newerBoard,
    held: updatingAll
  })

  const mirroring = liveApplyAllowed && !saving && !updating && !updatingAll && syncQuestion === undefined
  useLiveApply(mirroring && layerPreview.length === 0, reportLiveApply)
  useBoardPreview(mirroring)
  return null
}
