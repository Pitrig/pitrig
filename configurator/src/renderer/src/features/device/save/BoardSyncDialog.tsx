import { useState } from 'react'
import { boardName } from '@shared/board-names'
import { t } from '@shared/ui-text'

import { Button } from '@/components/ui/button'
import { ModalDialog } from '@/components/ui/modal-dialog'
import { readConfigurationFromBoard } from '@/features/configuration/configuration-actions'
import { useBoardSyncStore } from './board-sync-store'
import { useConnectionStore } from '../connection-store'
import { useDraftState } from '../draft/draft-state'
import { saveDraftToBoard, useSaveToBoardStore } from './save-to-board-store'

interface Attempt {
  key?: string
  busy?: 'board' | 'save'
  error?: string
}

const NO_ATTEMPT: Attempt = {}

export function BoardSyncDialog(): React.JSX.Element | null {
  const question = useBoardSyncStore((state) => state.question)
  const defer = useBoardSyncStore((state) => state.defer)
  const resolve = useBoardSyncStore((state) => state.resolve)
  const boardId = useConnectionStore((state) => state.session?.info.boardId)
  const saving = useSaveToBoardStore((state) => state.running)
  const { liveApplyBlockedReason, saveBlockedReason } = useDraftState()
  const [attempt, setAttempt] = useState<Attempt>(NO_ATTEMPT)
  const questionKey = question?.key
  const { busy, error } = attempt.key === questionKey ? attempt : NO_ATTEMPT

  if (!question?.open) return null

  const loadFromBoard = async (): Promise<void> => {
    setAttempt({ key: questionKey, busy: 'board' })
    const feedback = await readConfigurationFromBoard()
    if (feedback.kind === 'error') {
      setAttempt({ key: questionKey, error: feedback.message })
      return
    }
    setAttempt({ key: questionKey })
    resolve()
  }

  const saveToBoard = async (): Promise<void> => {
    resolve()
    setAttempt({ key: questionKey, busy: 'save' })
    await saveDraftToBoard()
    setAttempt({ key: questionKey })
  }

  const locked = busy !== undefined || saving
  const board = boardId ? boardName(boardId) : t('device.boardSyncDialog.theBoard')

  return (
    <ModalDialog label={t('device.boardSyncDialog.title')} className="w-[30rem] p-4" onClose={defer}>
      <div className="space-y-3">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-foreground">{t('device.boardSyncDialog.title')}</h2>
          <p className="text-muted-foreground">
            {t(`device.boardSyncDialog.reason.${question.reason}`, { board })}
          </p>
        </div>
        <div className="grid gap-2">
          <Button
            disabled={locked || saveBlockedReason !== undefined}
            title={saveBlockedReason ?? t('device.boardSyncDialog.writeTheDraftToThe')}
            onClick={() => void saveToBoard()}
          >
            {t('device.boardSyncDialog.saveTheDraftToThe')}
          </Button>
          <Button
            disabled={locked || liveApplyBlockedReason !== undefined}
            title={liveApplyBlockedReason ?? t('device.boardSyncDialog.mirrorTheDraftOnThe')}
            variant="outline"
            onClick={resolve}
          >
            {t('device.boardSyncDialog.showTheDraftOnThe')}
          </Button>
          <div className="grid gap-1">
            <Button disabled={locked} variant="outline" onClick={() => void loadFromBoard()}>
              <span className="grid">
                <span className={busy === 'board' ? 'invisible col-start-1 row-start-1' : 'col-start-1 row-start-1'}>
                  {t('device.boardSyncDialog.takeTheBoardSConfiguration')}
                </span>
                <span className={busy === 'board' ? 'col-start-1 row-start-1' : 'invisible col-start-1 row-start-1'}>
                  {t('templates.dashboardThumbnail.reading')}
                </span>
              </span>
            </Button>
            <p className="text-center text-muted-foreground">{t('device.boardSyncDialog.canBringBack')}</p>
          </div>
        </div>
        <p role="alert" className="min-h-8 rounded-md text-red-300">
          {error}
        </p>
        <Button data-autofocus className="w-full" variant="outline" onClick={defer}>
          {t('device.boardSyncDialog.decideLater')}
        </Button>
      </div>
    </ModalDialog>
  )
}
