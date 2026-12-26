import { Copy, Redo2, Trash2, Undo2 } from 'lucide-react'
import type { DeviceConfiguration, DisplayDescriptor } from '@shared/device'
import { t } from '@shared/ui-text'
import { Button } from '@/components/ui/button'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { deleteSelection, duplicateSelection, findWidget, useDashboardEditorStore } from '../../dashboard-editor'

export function EditButtons({
  configuration,
  display
}: {
  configuration: DeviceConfiguration | undefined
  display: DisplayDescriptor | undefined
}): React.JSX.Element {
  const selection = useDashboardEditorStore((state) => state.selection)
  const selectedIds = useDashboardEditorStore((state) => state.selectedIds)
  const select = useDashboardEditorStore((state) => state.select)
  const canUndo = useDraftStore((state) => state.past.length > 0)
  const canRedo = useDraftStore((state) => state.future.length > 0)
  const undo = useDraftStore((state) => state.undo)
  const redo = useDraftStore((state) => state.redo)
  const liveSelection = selectedIds.filter((id) => findWidget(configuration, id))
  const selectedExists =
    liveSelection.length > 0 ||
    (selection?.type === 'widget' && Boolean(findWidget(configuration, selection.id)))
  return (
    <div className="flex flex-none gap-1">
      <Button className="size-8 p-0" variant="outline" disabled={!canUndo} title={t('canvas.displayPreview.undoCmdCtrlZ')} onClick={() => undo()}>
        <Undo2 className="size-4" aria-hidden />
        <span className="sr-only">{t('canvas.displayPreview.undo')}</span>
      </Button>
      <Button className="size-8 p-0" variant="outline" disabled={!canRedo} title={t('canvas.displayPreview.redoShiftCmdCtrlZ')} onClick={() => redo()}>
        <Redo2 className="size-4" aria-hidden />
        <span className="sr-only">{t('canvas.displayPreview.redo')}</span>
      </Button>
      <Button
        className="size-8 p-0"
        variant="outline"
        disabled={!selectedExists}
        title={t('canvas.displayPreview.duplicateTheSelectionCmdCtrl')}
        onClick={() => {
          if (display) duplicateSelection(liveSelection, display)
        }}
      >
        <Copy className="size-4" aria-hidden />
        <span className="sr-only">{t('canvas.displayPreview.duplicate')}</span>
      </Button>
      <Button
        className="size-8 p-0 text-red-400 hover:text-red-300"
        variant="outline"
        disabled={!selectedExists}
        title={t('canvas.displayPreview.deleteTheSelectionDelete')}
        onClick={() => {
          if (liveSelection.length > 0) deleteSelection(liveSelection)
          else select(undefined)
        }}
      >
        <Trash2 className="size-4" aria-hidden />
        <span className="sr-only">{t('common.delete')}</span>
      </Button>
    </div>
  )
}
