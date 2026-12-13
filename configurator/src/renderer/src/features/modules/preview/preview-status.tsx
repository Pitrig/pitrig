import { DocumentStatusChip } from '@/features/device/document-status'
import { useHeldSession } from '@/features/device/use-held-session'
import { useModulesStore } from '../modules-store'
import { useShownOnBoard } from '../outputs/use-shown-on-board'
import { t } from '@shared/ui-text'

const SLOT =
  'flex h-6 w-56 flex-none items-center justify-end overflow-hidden [&>*]:block! [&>*]:min-w-0 [&>*]:truncate'

export function ModulesStatusChip(): React.JSX.Element | null {
  if (!useHeldSession()) return null
  return (
    <div className={SLOT}>
      <DocumentStatusChip document="modules" />
    </div>
  )
}

export function PreviewState(): React.JSX.Element {
  const error = useModulesStore((state) => state.previewError)
  const { onBoard } = useShownOnBoard()
  const text = error
    ? t('modules.previewStatus.boardRefusedThePreview')
    : onBoard
      ? t('modules.previewStatus.previewingOnTheBoard')
      : t('modules.previewStatus.previewingHereOnly')
  const tone = error ? 'text-red-300' : onBoard ? 'text-sky-300' : ''
  return (
    <span className={`block truncate ${tone}`} title={error ?? text}>
      {text}
    </span>
  )
}
