import { Redo2, Undo2 } from 'lucide-react'

import { useDraftStore } from '@/features/device/draft/draft-store'
import { t } from '@shared/ui-text'

const BUTTON =
  'flex size-8 flex-none items-center justify-center rounded-md border text-muted-foreground hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40'

export function UndoButtons(): React.JSX.Element {
  const canUndo = useDraftStore((state) => state.past.length > 0)
  const canRedo = useDraftStore((state) => state.future.length > 0)
  const undo = useDraftStore((state) => state.undo)
  const redo = useDraftStore((state) => state.redo)
  return (
    <div className="flex flex-none items-center gap-1">
      <button
        type="button"
        className={BUTTON}
        disabled={!canUndo}
        aria-label={t('modules.history.undo')}
        title={t('modules.history.undo')}
        onClick={undo}
      >
        <Undo2 aria-hidden="true" className="size-4" />
      </button>
      <button
        type="button"
        className={BUTTON}
        disabled={!canRedo}
        aria-label={t('modules.history.redo')}
        title={t('modules.history.redo')}
        onClick={redo}
      >
        <Redo2 aria-hidden="true" className="size-4" />
      </button>
    </div>
  )
}
