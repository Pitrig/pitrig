import { documentsDiffering } from '@shared/configuration-documents'
import { t } from '@shared/ui-text'
import { saveConfigurationFile } from '@/features/configuration/configuration-actions'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { saveDraftToBoard } from '@/features/device/save/save-to-board-store'
import { showNotice } from './notice-store'
import { useConnectionStore } from '@/features/device/connection-store'

const SOURCE = 'file-save'

function boardHoldsOldVersion(): boolean {
  const { draft, activeConfiguration } = useDraftStore.getState()
  const { session } = useConnectionStore.getState()
  const board = activeConfiguration ?? session?.configuration
  return Boolean(draft && session && board && documentsDiffering(draft, board).length > 0)
}

export async function saveFileWithNotice(): Promise<void> {
  const feedback = await saveConfigurationFile()
  if (!feedback) return
  if (feedback.kind === 'error') {
    showNotice({
      source: SOURCE,
      kind: 'error',
      title: t('notices.file.notSaved'),
      detail: feedback.message
    })
    return
  }
  const fileName = useDraftStore.getState().draftFileName ?? t('notices.file.aFile')
  const old = boardHoldsOldVersion()
  showNotice({
    source: SOURCE,
    kind: 'success',
    title: t('notices.file.saved', { file: fileName }),
    ...(old
      ? {
          detail: t('notices.file.boardOld'),
          actions: [
            {
              label: t('device.saveToBoardUi.saveToBoard'),
              run: () => void saveDraftToBoard(),
              primary: true
            }
          ]
        }
      : {})
  })
}
