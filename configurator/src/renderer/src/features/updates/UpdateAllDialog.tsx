import { Check, Circle, CircleAlert, CircleMinus, LoaderCircle } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { ModalDialog } from '@/components/ui/modal-dialog'
import { BoardUpdateSteps } from '@/features/firmware-update/BoardUpdateSteps'
import { useBoardUpdateStore } from '@/features/firmware-update/board-update-store'
import { useDraftState } from '@/features/device/draft/draft-state'
import { useConnectionStore } from '@/features/device/connection-store'
import { useBridgeStore } from '@/features/telemetry/bridge-store'
import { t } from '@shared/ui-text'
import { UpdateAllQuestion } from './UpdateAllQuestion'
import { useUpdateAllAsk } from './update-all-ask'
import { useUpdateStore } from './update-store'
import { UPDATE_ALL_STEPS, type UpdateAllStep } from './update-all-steps'
import { closeUpdateAll, runUpdateAll, useUpdateAllStore } from './update-all-store'

const ICONS = {
  waiting: <Circle aria-hidden="true" className="size-4 text-muted-foreground" />,
  running: <LoaderCircle aria-hidden="true" className="size-4 animate-spin text-sky-400" />,
  restarting: <LoaderCircle aria-hidden="true" className="size-4 animate-spin text-sky-400" />,
  done: <Check aria-hidden="true" className="size-4 text-emerald-500" />,
  skipped: <CircleMinus aria-hidden="true" className="size-4 text-muted-foreground" />,
  failed: <CircleAlert aria-hidden="true" className="size-4 text-red-400" />
}

function Detail({ step }: { step: UpdateAllStep }): React.JSX.Element | null {
  const view = useUpdateAllStore((state) => state.steps[step])
  const app = useUpdateStore((state) => state.status?.app)
  const download = useUpdateStore((state) => state.status?.firmwareDownload)
  const updating = useBoardUpdateStore((state) => state.running)
  const asking = useUpdateAllAsk((state) => state.question !== undefined)
  const progress = useBoardUpdateStore((state) => state.progress)
  if (view.state === 'running' && step === 'board') {
    if (asking) return <UpdateAllQuestion />
    if (updating) return <BoardUpdateSteps progress={progress} />
    if (download !== undefined) {
      return <p>{t('updates.firmware.downloading', { progress: download })}</p>
    }
  }
  if (view.state === 'running' && step === 'app' && app?.state === 'downloading') {
    return <p>{t('updates.section.downloading', { progress: app.progress ?? 0 })}</p>
  }
  if (!view.message) return null
  return (
    <p className={view.state === 'failed' ? 'whitespace-pre-line text-red-300' : 'whitespace-pre-line'}>
      {view.message}
    </p>
  )
}

function StepRow({ step }: { step: UpdateAllStep }): React.JSX.Element {
  const view = useUpdateAllStore((state) => state.steps[step])
  const running = useUpdateAllStore((state) => state.running)
  return (
    <li className="flex items-start gap-3 border-b py-2.5">
      <span className="mt-0.5 flex-none">{ICONS[view.state]}</span>
      <div className="min-w-0 flex-1 text-muted-foreground">
        <p className="text-[13px] font-medium text-foreground">{t(`updates.all.step.${step}`)}</p>
        <Detail step={step} />
      </div>
      {view.state === 'failed' && !running ? (
        <Button className="h-7 flex-none" variant="outline" onClick={() => void runUpdateAll(step)}>
          {t('updates.all.tryAgain')}
        </Button>
      ) : null}
    </li>
  )
}

export function UpdateAllDialog(): React.JSX.Element | null {
  const open = useUpdateAllStore((state) => state.open)
  return open ? <OpenDialog /> : null
}

function OpenDialog(): React.JSX.Element {
  const running = useUpdateAllStore((state) => state.running)
  const started = useUpdateAllStore((state) => state.started)
  const playing = useBridgeStore((state) => state.status.plugin?.playing === true)
  const connected = useConnectionStore((state) => state.session !== undefined)
  const { dirtyDocuments } = useDraftState()
  return (
    <ModalDialog
      label={t('updates.all.title')}
      className="w-[32rem] space-y-3 p-4"
      dismissible={!running}
      onClose={closeUpdateAll}
    >
      <h2 className="text-sm font-semibold text-foreground">{t('updates.all.title')}</h2>
      <p className="text-muted-foreground">{t('updates.all.intro')}</p>
      <ol className="border-t">
        {UPDATE_ALL_STEPS.map((step) => (
          <StepRow key={step} step={step} />
        ))}
      </ol>
      {playing ? <p className="text-amber-400">{t('updates.all.gameRuns')}</p> : null}
      {!started && connected && dirtyDocuments.length > 0 ? (
        <p className="text-amber-400">{t('updates.all.unsaved')}</p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button variant="outline" disabled={running} onClick={closeUpdateAll}>
          {started ? t('common.close') : t('common.cancel')}
        </Button>
        {started ? null : (
          <Button data-autofocus disabled={playing} onClick={() => void runUpdateAll()}>
            {t('updates.all.start')}
          </Button>
        )}
      </div>
    </ModalDialog>
  )
}
