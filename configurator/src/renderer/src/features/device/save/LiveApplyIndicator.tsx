import { Button } from '@/components/ui/button'
import { useBoardSyncStore } from './board-sync-store'
import { useConnectionStore } from '../connection-store'
import { useDraftProblem } from '../draft/draft-problem'
import { useDraftState } from '../draft/draft-state'
import { useLiveApplyStore } from './live-apply-store'
import { revealWidget } from '../draft/reveal-problem'
import { useSaveToBoardStore } from './save-to-board-store'
import { StatusChip } from '../StatusChip'
import { t } from '@shared/ui-text'

export function LiveApplyIndicator(): React.JSX.Element {
  return (
    <div className="flex h-7 min-w-0 items-center justify-end">
      <SlotContent />
    </div>
  )
}

function SlotContent(): React.JSX.Element | null {
  const connected = useConnectionStore((state) => state.status === 'connected')
  const saving = useSaveToBoardStore((state) => state.running)
  const pending = useLiveApplyStore((state) => state.pending)
  const error = useLiveApplyStore((state) => state.error)
  const question = useBoardSyncStore((state) => state.question)
  const reopen = useBoardSyncStore((state) => state.reopen)
  const problem = useDraftProblem()
  const { liveApplyBlockedReason, boardShowsDraft } = useDraftState()
  if (saving) return null

  if (problem) {
    const widgetId = problem.widgetId
    return (
      <StatusChip
        tone="red"
        role="alert"
        label={t('device.liveApplyIndicator.oneProblem')}
        title={problem.message}
      >
        {(close) => (
          <>
            <p className="break-words">{problem.message}</p>
            {widgetId ? (
              <Button
                variant="outline"
                className="h-6 self-start"
                onClick={() => {
                  if (revealWidget(widgetId)) close()
                }}
              >
                {t('device.liveApplyIndicator.show')}
              </Button>
            ) : null}
          </>
        )}
      </StatusChip>
    )
  }
  if (!connected) return null
  if (question) {
    return (
      <StatusChip
        tone="amber"
        role="status"
        label={t('device.liveApplyIndicator.boardNotFollowing')}
        title={t('device.liveApplyIndicator.theBoardRunsItsOwn')}
      >
        {(close) => (
          <>
            <p>{t('device.liveApplyIndicator.theBoardRunsItsOwn')}</p>
            <Button
              variant="outline"
              className="h-6 self-start"
              onClick={() => {
                close()
                reopen()
              }}
            >
              {t('device.liveApplyIndicator.resolve')}
            </Button>
          </>
        )}
      </StatusChip>
    )
  }
  if (error) {
    const text = t('device.liveApplyIndicator.livePreviewFailedError', { error })
    return (
      <StatusChip
        tone="amber"
        role="status"
        label={t('device.liveApplyIndicator.livePreviewFailed')}
        title={text}
      >
        {() => <p className="break-words">{text}</p>}
      </StatusChip>
    )
  }
  if (pending) return <Quiet text={t('device.liveApplyIndicator.applyingToTheBoard')} />
  if (liveApplyBlockedReason) {
    return (
      <StatusChip
        tone="amber"
        role="status"
        label={t('device.liveApplyIndicator.boardNotFollowing')}
        title={liveApplyBlockedReason}
      >
        {() => (
          <p className="break-words">
            {t('device.liveApplyIndicator.theBoardIsNotFollowing', { liveApplyBlockedReason })}
          </p>
        )}
      </StatusChip>
    )
  }
  if (!boardShowsDraft) return <Quiet text={t('device.liveApplyIndicator.sendingToTheBoard')} />
  return null
}

function Quiet({ text }: { text: string }): React.JSX.Element {
  return (
    <span role="status" className="truncate text-xs text-muted-foreground" title={text}>
      {text}
    </span>
  )
}
