import { useState } from 'react'

import type { PitrigBoardId } from '@shared/device'
import { useWorkspaceStore } from '@/app/workspace/workspace-store'
import { Button } from '@/components/ui/button'
import { connectAutomatically } from '@/features/device/connect-choice'
import { useDeviceStore } from '@/features/device/device-store'
import { openFirstInstall } from '@/features/firmware-update/first-install/first-install-store'
import { createConfiguration, openConfigurationFile } from '@/features/configuration/configuration-actions'
import { BoardChoice } from './BoardPicker'
import { t } from '@shared/ui-text'

function Choice({
  title,
  hint,
  children
}: {
  title: string
  hint: string
  children: React.ReactNode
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

export function EmptyCanvas(): React.JSX.Element {
  const session = useDeviceStore((state) => state.session)
  const offlineBoard = useDeviceStore((state) => state.offlineBoard)
  const setOfflineBoard = useDeviceStore((state) => state.setOfflineBoard)
  const setDashboardView = useWorkspaceStore((state) => state.setDashboardView)
  const [message, setMessage] = useState<string>()
  const [connecting, setConnecting] = useState(false)
  const board = session?.info.boardId ?? offlineBoard ?? ''

  const connect = async (): Promise<void> => {
    setConnecting(true)
    setMessage(undefined)
    try {
      const result = await connectAutomatically()
      if (!result.ok) setMessage(result.error.message)
    } finally {
      setConnecting(false)
    }
  }

  return (
    <div className="flex size-full flex-col items-center justify-center-safe gap-3 overflow-auto p-4 text-center">
      <p className="text-sm text-zinc-400">{t('canvas.displayPreview.noDashboardOpen')}</p>
      <ul className="w-full max-w-md space-y-1.5">
        {session ? null : (
          <>
            <Choice title={t('start.empty.hasPitrig')} hint={t('start.empty.hasPitrigHint')}>
              <Button disabled={connecting} onClick={() => void connect()}>
                <span className="grid">
                  <span className={`col-start-1 row-start-1 ${connecting ? 'invisible' : ''}`}>
                    {t('start.empty.connect')}
                  </span>
                  <span className={`col-start-1 row-start-1 ${connecting ? '' : 'invisible'}`}>
                    {t('start.empty.connecting')}
                  </span>
                </span>
              </Button>
            </Choice>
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
      ) : (
        <BoardChoice
          value={board as PitrigBoardId | ''}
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
