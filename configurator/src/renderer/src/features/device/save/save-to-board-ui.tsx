import { Button } from '@/components/ui/button'
import { ModalDialog } from '@/components/ui/modal-dialog'
import { cn } from '@/lib/utils'
import { useNoticeStore } from '@/features/notices/notice-store'
import { UnresolvedFontsDialog } from '@/features/font-library/UnresolvedFontsDialog'
import { updateBoardFromRelease } from '@/features/updates/update-store'
import { useConnectionStore } from '../connection-store'
import { useDraftState } from '../draft/draft-state'
import { saveDraftToBoard, useSaveToBoardStore } from './save-to-board-store'
import { releaseDropsLink } from '@shared/app-updates'
import { t } from '@shared/ui-text'

function SaveLabel({ active, children }: { active: boolean; children: string }): React.JSX.Element {
  return (
    <span className={cn('col-start-1 row-start-1 whitespace-nowrap', !active && 'invisible')}>
      {children}
    </span>
  )
}

export function SaveToBoardButton({
  className,
  disabled
}: {
  className?: string
  disabled?: boolean
}): React.JSX.Element {
  const running = useSaveToBoardStore((state) => state.running)
  const progress = useSaveToBoardStore((state) => state.progress)
  const failedFlag = useSaveToBoardStore((state) => state.failed)
  const errorShown = useNoticeStore((state) =>
    state.notices.some((notice) => notice.source === 'save' && notice.kind === 'error')
  )
  const savedAt = useSaveToBoardStore((state) => state.savedAt)
  const { saveBlockedReason } = useDraftState()
  const failed = failedFlag && errorShown && !running
  const percent =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.completed / progress.total) * 100))
      : undefined
  const saving =
    percent === undefined
      ? t('device.saveToBoardUi.saving')
      : t('notices.save.savingPercent', { percent })
  const showSaved = savedAt !== undefined && !running && !failed
  return (
    <Button
      className={cn('grid flex-none', className)}
      variant={failed ? 'destructive' : 'default'}
      disabled={disabled || running || (saveBlockedReason !== undefined && !failed)}
      title={saveBlockedReason ?? t('device.saveToBoardUi.writeTheDashboardToThe')}
      onClick={() => void saveDraftToBoard()}
    >
      <SaveLabel active={!running && !showSaved && !failed}>
        {t('device.saveToBoardUi.saveToBoard')}
      </SaveLabel>
      <SaveLabel active={running}>{saving}</SaveLabel>
      <SaveLabel active={showSaved}>{t('notices.save.savedLabel')}</SaveLabel>
      <SaveLabel active={failed}>{t('notices.save.notSavedLabel')}</SaveLabel>
    </Button>
  )
}

export function FirmwareBehindGate(): React.JSX.Element | null {
  const message = useSaveToBoardStore((state) => state.firmwareBehind)
  const dismiss = useSaveToBoardStore((state) => state.dismissFirmwareBehind)
  const selfUpdating = useConnectionStore(
    (state) =>
      state.session?.firmware?.storageAvailable === true &&
      !releaseDropsLink(state.session, state.connection)
  )
  if (!message) return null
  return (
    <ModalDialog
      label={t('device.saveToBoardUi.needsNewerFirmware')}
      className="w-[28rem] space-y-3 p-4"
      onClose={dismiss}
    >
      <h2 className="text-sm font-semibold text-foreground">
        {t('device.saveToBoardUi.needsNewerFirmware')}</h2>
      <p className="break-words text-muted-foreground">{message}</p>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={dismiss}>
          {t('common.close')}</Button>
        {selfUpdating ? (
          <Button
            onClick={() => {
              dismiss()
              void updateBoardFromRelease()
            }}
          >
            {t('device.saveToBoardUi.updateBoard')}</Button>
        ) : null}
      </div>
    </ModalDialog>
  )
}

export function UnresolvedFontsGate(): React.JSX.Element | null {
  const families = useSaveToBoardStore((state) => state.unresolvedFonts)
  const dismiss = useSaveToBoardStore((state) => state.dismissUnresolvedFonts)
  if (!families) return null
  return (
    <UnresolvedFontsDialog
      families={families}
      onRetry={() => {
        dismiss()
        void saveDraftToBoard()
      }}
      onClose={dismiss}
    />
  )
}
