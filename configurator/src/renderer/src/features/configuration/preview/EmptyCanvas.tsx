import { useState } from 'react'

import type { PitrigBoardId } from '@shared/device'
import { useWorkspaceStore } from '@/app/workspace/workspace-store'
import { Button } from '@/components/ui/button'
import { useBoardOpening } from '@/features/boards/board-link'
import { useBoardsStore } from '@/features/boards/boards-store'
import { useConnectionStore } from '@/features/device/connection-store'
import { openFirstInstall } from '@/features/firmware-update/first-install/first-install-store'
import { createConfiguration, openConfigurationFile } from '@/features/configuration/configuration-actions'
import { BoardChoice } from './BoardPicker'
import { CanvasNote } from './CanvasNote'
import { t } from '@shared/ui-text'

function Choice({
  title,
  hint,
  children
}: {
  title: string
  hint: string
  children?: React.ReactNode
}): React.JSX.Element {
  return (
    <li className="grid grid-cols-[1fr_9rem] items-center gap-3 rounded-md border p-2 text-left">
      <div className="min-w-0">
        <p className="text-xs font-medium text-zinc-200">{title}</p>
        <p className="text-[11px] text-zinc-500">{hint}</p>
      </div>
      {children}
    </li>
  )
}

export function EmptyCanvas(): React.JSX.Element | null {
  const ready = useBoardsStore((state) => state.ready)
  const waitsForGame = useBoardsStore((state) => state.waitsForGame)
  const opening = useBoardOpening()
  if (!ready) return null
  if (opening !== undefined) return <CanvasNote text={opening} />
  if (waitsForGame) return <CanvasNote text={t('boards.canvas.choose')} />
  return <EmptyChoices />
}

function EmptyChoices(): React.JSX.Element {
  const session = useConnectionStore((state) => state.session)
  const offlineBoard = useConnectionStore((state) => state.offlineBoard)
  const setOfflineBoard = useConnectionStore((state) => state.setOfflineBoard)
  const setDashboardView = useWorkspaceStore((state) => state.setDashboardView)
  const selected = useConnectionStore((state) => state.board !== undefined)
  const [message, setMessage] = useState<string>()
  const board = session?.info.boardId ?? offlineBoard ?? ''

  return (
    <div className="flex size-full flex-col items-center justify-center-safe gap-3 overflow-auto p-4 text-center">
      <p className="text-sm text-zinc-400">{t('canvas.displayPreview.noDashboardOpen')}</p>
      <ul className="w-full max-w-md space-y-1.5">
        {session ? null : (
          <>
            <Choice title={t('start.empty.hasPitrig')} hint={t('start.empty.hasPitrigHint')} />
            <Choice title={t('start.empty.newBoard')} hint={t('start.empty.newBoardHint')}>
              <Button variant="outline" onClick={() => openFirstInstall()}>
                {t('start.empty.install')}
              </Button>
            </Choice>
          </>
        )}
        <Choice title={t('start.empty.justLooking')} hint={t('start.empty.justLookingHint')}>
          <Button variant="outline" onClick={() => setDashboardView('templates')}>
            {t('start.empty.templates')}
          </Button>
        </Choice>
      </ul>
      {session ? (
        <p className="max-w-xs text-[11px] text-zinc-500">
          {t('canvas.displayPreview.authoringForTheConnectedBoardid', { boardId: session.info.boardId })}
        </p>
      ) : selected ? null : (
        <BoardChoice
          value={board}
          onChange={(next) => {
            setOfflineBoard(next || undefined)
            setMessage(undefined)
          }}
        />
      )}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button
          variant="outline"
          className="h-7 px-2"
          disabled={!board}
          title={board ? undefined : t('canvas.displayPreview.chooseABoardFirst')}
          onClick={() => void createConfiguration(board as PitrigBoardId).then((feedback) => setMessage(feedback.message))}
        >
          {t('canvas.displayPreview.newDashboard')}
        </Button>
        <Button
          variant="outline"
          className="h-7 px-2"
          onClick={() => void openConfigurationFile().then((result) => setMessage(result?.message))}
        >
          {t('modules.noConfiguration.openFile')}
        </Button>
      </div>
      <p role="status" className="min-h-4 max-w-xs text-[11px] text-zinc-500">
        {message}
      </p>
    </div>
  )
}
