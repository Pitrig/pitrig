import { Badge } from '@/components/ui/badge'
import { DocumentStatusChip } from '@/features/device/document-status'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { useHeldSession } from '@/features/device/use-held-session'
import { useModulesStore } from '../modules-store'
import { useShownOnBoard } from '../outputs/use-shown-on-board'
import { previewConfiguration } from './board-preview'
import { t } from '@shared/ui-text'

const SLOT =
  'flex h-6 w-56 flex-none items-center justify-end overflow-hidden [&>*]:block! [&>*]:min-w-0 [&>*]:truncate'

export function ModulesStatusChip(): React.JSX.Element | null {
  const draft = useDraftStore((state) => state.draft)
  const preview = useModulesStore((state) => state.preview)
  const refused = useModulesStore((state) => state.previewError !== undefined)
  const plays = draft !== undefined && previewConfiguration(draft, preview) !== undefined
  const { onBoard } = useShownOnBoard()
  if (!useHeldSession()) return null
  return (
    <div className={SLOT}>
      {plays && !refused && onBoard ? (
        <Badge className="border-sky-500/40 bg-sky-500/15 text-sky-300" variant="outline">
          {t('modules.previewStatus.previewingOnTheBoard')}
        </Badge>
      ) : (
        <DocumentStatusChip document="modules" />
      )}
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
