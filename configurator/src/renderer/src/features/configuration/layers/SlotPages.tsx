import { pagesOf, widgetsOf } from '@shared/configuration-access'
import type { SlotWidgetConfiguration } from '@shared/configuration-schema'
import { visibleSlotPage } from '../preview/canvas-geometry'
import { useDashboardEditorStore } from '../dashboard-editor'
// eslint-disable-next-line import-x/no-cycle
import { LayerList } from './LayerList'
import type { RowState } from './layer-row-state'
import { useLayerOpenStore } from './layer-open-store'
import { pageDrop } from './page-drop'
import { t } from '@shared/ui-text'

export function SlotPages({
  slot,
  slotId,
  ...rowState
}: { slot: SlotWidgetConfiguration; slotId: string } & RowState): React.JSX.Element {
  const searching = useLayerOpenStore((state) => state.query.trim() !== '')
  const slotPage = useDashboardEditorStore((state) => state.slotPage)
  const setSlotPage = useDashboardEditorStore((state) => state.setSlotPage)
  const visible = visibleSlotPage(slot, slotPage)
  return (
    <>
      {pagesOf(slot).map((page, index) => {
        if (!searching && index !== visible) return null
        const { over, onDragOver, onDrop } = pageDrop(slotId, index, rowState)
        return (
          <div key={index}>
            <div
              onDragOver={onDragOver}
              onDrop={onDrop}
              className={`flex items-center gap-1 rounded-md px-1 ${
                over ? 'ring-2 ring-inset ring-sky-400' : ''
              }`}
            >
              <button
                type="button"
                aria-pressed={index === visible}
                title={t('layers.slotPages.drawThisPageOnThe')}
                className={`min-h-6 min-w-0 flex-1 truncate text-left ${
                  index === visible ? 'font-medium' : 'text-muted-foreground'
                }`}
                onClick={() => setSlotPage(slotId, index)}
              >
                {page.in_loop === false
                  ? t('layers.slotPages.pageNumberNotInLoop', { number: index + 1 })
                  : t('common.pageNumber', { number: index + 1 })}
              </button>
            </div>
            <div className="ml-3 border-l border-sky-500/30 pl-1">
              <LayerList widgets={widgetsOf(page)} {...rowState} />
            </div>
          </div>
        )
      })}
    </>
  )
}
