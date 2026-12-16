import { useDraftStore } from '@/features/device/draft/draft-store'
import { withEditGroup } from '@/features/device/edit-group'
import { canMoveWidgetInto, moveWidgetInto, useDashboardEditorStore } from '../dashboard-editor'
import { dropOrder, type RowState } from './layer-row-state'

export interface PageDrop {
  over: boolean
  onDragOver: (event: React.DragEvent<HTMLElement>) => void
  onDrop: (event: React.DragEvent<HTMLElement>) => void
}

export function pageDrop(
  slotId: string,
  page: number,
  { dragged, setDragged, dropTarget, setDropTarget }: RowState
): PageDrop {
  const over = dropTarget?.id === slotId && dropTarget.page === page
  const droppable = (): boolean =>
    dragged !== undefined &&
    dragged.length > 0 &&
    dragged.every((entry) => canMoveWidgetInto(entry, slotId, page))
  return {
    over,
    onDragOver: (event) => {
      if (!droppable()) return
      event.preventDefault()
      event.stopPropagation()
      event.dataTransfer.dropEffect = 'move'
      if (!over) setDropTarget({ id: slotId, band: 'inside', page })
    },
    onDrop: (event) => {
      event.preventDefault()
      event.stopPropagation()
      if (dragged && droppable()) {
        withEditGroup(() => {
          for (const entry of dropOrder(useDraftStore.getState().draft, dragged, 'inside')) {
            moveWidgetInto(entry, slotId, page)
          }
        })
        useDashboardEditorStore.getState().setSlotPage(slotId, page)
      }
      setDragged(undefined)
      setDropTarget(undefined)
    }
  }
}
