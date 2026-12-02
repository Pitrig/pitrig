import { Eye, EyeOff, Lock, LockOpen, Ungroup } from 'lucide-react'

import { useDeviceStore } from '@/features/device/device-store'
import { useDraftProblem } from '@/features/device/draft-problem'
import { withEditGroup } from '@/features/device/edit-group'
import { isContainer, pagesOf, stackOrder } from '@shared/configuration-access'
import type { WidgetConfiguration } from '@shared/configuration-schema'
import {
  type DropRelation,
  canMoveWidget,
  moveWidget,
  unwrapShape,
  useDashboardEditorStore
} from '../dashboard-editor'
import { areSiblings, dropOrder, type RowState } from './layer-row-state'
import { childrenOf, heldCount, matchesQuery } from './layer-filter'
import { pageDrop } from './page-drop'
import { useLayerOpenStore } from './layer-open-store'
import { RenameField } from './RenameField'
import { SlotChips } from '../preview/SlotChips'
import { useSlotPeekStore } from '../preview/slot-peek-store'
// eslint-disable-next-line import-x/no-cycle
import { SlotPages } from './SlotPages'
import { t } from '@shared/ui-text'

const MAXIMUM_INLINE_CHIPS = 4

export function LayerList({
  widgets,
  flat = false,
  ...rowState
}: { widgets: WidgetConfiguration[]; flat?: boolean } & RowState): React.JSX.Element {
  const { dragged, setDragged, renaming, setRenaming, dropTarget, setDropTarget, openMenu } =
    rowState
  const draft = useDeviceStore((state) => state.draft)
  const selectedIds = useDashboardEditorStore((state) => state.selectedIds)
  const select = useDashboardEditorStore((state) => state.select)
  const extendSelection = useDashboardEditorStore((state) => state.extendSelection)
  const locked = useDashboardEditorStore((state) => state.locked)
  const hidden = useDashboardEditorStore((state) => state.hidden)
  const toggleLocked = useDashboardEditorStore((state) => state.toggleLocked)
  const toggleHidden = useDashboardEditorStore((state) => state.toggleHidden)
  const opened = useLayerOpenStore((state) => state.opened)
  const query = useLayerOpenStore((state) => state.query)
  const toggleOpened = useLayerOpenStore((state) => state.toggle)
  const problem = useDraftProblem()

  const topFirst = stackOrder(widgets)
    .map(({ widget }) => widget)
    .reverse()
    .filter((widget) => matchesQuery(widget, query))

  const bandAt = (
    event: React.DragEvent<HTMLElement>,
    id: string,
    container: boolean
  ): DropRelation | undefined => {
    if (!dragged || dragged.length === 0) return undefined
    const box = event.currentTarget.getBoundingClientRect()
    const position = box.height > 0 ? (event.clientY - box.top) / box.height : 0.5
    const legal = (band: DropRelation): DropRelation | undefined =>
      dragged.every(
        (entry) => canMoveWidget(entry, band, id) && (!flat || areSiblings(draft, entry, id))
      )
        ? band
        : undefined
    if (!flat && container && dragged.every((entry) => canMoveWidget(entry, 'inside', id))) {
      if (position < 0.25) return legal('above')
      if (position > 0.75) return legal('below')
      return 'inside'
    }
    return legal(position < 0.5 ? 'above' : 'below')
  }

  const applyDrop = (band: DropRelation, id: string): void => {
    if (!dragged) return
    withEditGroup(() => {
      for (const entry of dropOrder(draft, dragged, band)) moveWidget(entry, band, id)
    })
  }

  return (
    <>
      {topFirst.map((widget) => {
        const id = widget.id
        if (!id) return null
        const selected = selectedIds.includes(id)
        const held = heldCount(widget)
        const container = widget.type === 'shape'
        const slot = widget.type === 'slot' && pagesOf(widget).length > 0 ? widget : undefined
        const crowded = slot !== undefined && pagesOf(slot).length > MAXIMUM_INLINE_CHIPS
        const holds = held > 0 || slot !== undefined
        const open = holds && (query.trim() !== '' || Boolean(opened[id]))
        const band = dropTarget?.id === id && dropTarget.page === undefined ? dropTarget.band : undefined
        return (
          <div key={id}>
          <div
            data-layer-id={id}
            draggable
            onPointerEnter={() => useSlotPeekStore.getState().hover(slot ? id : undefined)}
            onContextMenu={(event) => openMenu(event, id)}
            onDragStart={(event) => {
              setDragged(selectedIds.includes(id) ? selectedIds : [id])
              event.dataTransfer.effectAllowed = 'move'
            }}
            onDragOver={(event) => {
              const over = bandAt(event, id, isContainer(widget))
              if (!over) return
              event.preventDefault()
              event.dataTransfer.dropEffect = 'move'
              if (dropTarget?.id !== id || dropTarget.band !== over || dropTarget.page !== undefined) {
                setDropTarget({ id, band: over })
              }
            }}
            onDrop={(event) => {
              event.preventDefault()
              const over = bandAt(event, id, isContainer(widget))
              if (over) applyDrop(over, id)
              setDragged(undefined)
              setDropTarget(undefined)
            }}
            onDragEnd={() => {
              setDragged(undefined)
              setDropTarget(undefined)
            }}
            className={`relative flex items-center gap-1 rounded-md border min-h-6 px-2 ${
              crowded ? 'flex-wrap' : ''
            } ${
              selected ? 'border-sky-500! bg-sky-500/10' : 'border-transparent! hover:bg-muted'
            } ${dragged?.includes(id) ? 'opacity-50' : ''} ${
              band === 'inside' ? 'ring-2 ring-inset ring-sky-400' : ''
            }`}
          >
            {band === 'above' || band === 'below' ? (
              <span
                aria-hidden
                className={`pointer-events-none absolute inset-x-0 h-0.5 bg-sky-400 ${
                  band === 'above' ? '-top-px' : '-bottom-px'
                }`}
              />
            ) : null}
            <span
              className="cursor-grab text-muted-foreground"
              title={t('shortcuts.dragToRestackOrOntoTheMiddleOfAContainerToMoveItInside')}
            >
              ⠿
            </span>
            <button
              type="button"
              aria-expanded={holds ? open : undefined}
              title={
                holds ? (open ? t('layers.layerList.fold') : t('layers.layerList.unfold')) : undefined
              }
              disabled={!holds}
              className="flex size-6 flex-none items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-0"
              onClick={() => toggleOpened(id)}
            >
              {holds ? (open ? '▾' : '▸') : '·'}
            </button>
            {renaming === id ? (
              <RenameField id={id} onDone={() => setRenaming(undefined)} />
            ) : (
              <button
                type="button"
                className={`min-w-0 flex-1 truncate text-left ${hidden[id] ? 'text-muted-foreground line-through' : ''}`}
                title={t('layers.layerList.typeDoubleClickToRename', { type: widget.type })}
                onClick={(event) =>
                  event.shiftKey ? extendSelection(id) : select({ type: 'widget', id })
                }
                onDoubleClick={() => setRenaming(id)}
              >
                {id}
              </button>
            )}
            {problem?.widgetId === id ? (
              <span
                role="img"
                aria-label={problem.message}
                title={problem.message}
                className="size-2 flex-none rounded-full bg-red-500"
              />
            ) : null}
            {slot ? (
              crowded ? null : <SlotChips slot={slot} size="sm" dropOf={(page) => pageDrop(id, page, rowState)} />
            ) : (
              <span className="flex-none text-muted-foreground">{widget.type}</span>
            )}
            {container ? (
              <span
                title={t('layers.layerList.widgetsHeld', { count: held })}
                className="min-w-5 flex-none rounded-full bg-muted px-1 text-center text-[10px] tabular-nums text-muted-foreground"
              >
                {held}
              </span>
            ) : null}
            {widget.type === 'shape' && held > 0 ? (
              <button
                type="button"
                aria-label={t('layers.layerList.unwrapPuttingTheWidgetsBack')}
                className="flex size-6 flex-none items-center justify-center text-muted-foreground hover:text-foreground"
                title={t('layers.layerList.unwrapPuttingTheWidgetsBack')}
                onClick={() => {
                  const released = unwrapShape(id)
                  if (released.length > 0) {
                    useDashboardEditorStore.getState().selectMany(released)
                  }
                }}
              >
                <Ungroup aria-hidden className="size-3" />
              </button>
            ) : null}
            <button
              type="button"
              className={`flex size-6 flex-none items-center justify-center hover:text-foreground ${
                locked[id] ? 'text-foreground' : 'text-muted-foreground'
              }`}
              aria-label={locked[id] ? t('layers.layerList.unlock') : t('layers.layerList.lockSoTheCanvasCannot')}
              title={locked[id] ? t('layers.layerList.unlock') : t('layers.layerList.lockSoTheCanvasCannot')}
              onClick={() => toggleLocked(id)}
            >
              {locked[id] ? (
                <Lock aria-hidden className="size-3" />
              ) : (
                <LockOpen aria-hidden className="size-3" />
              )}
            </button>
            <button
              type="button"
              className={`flex size-6 flex-none items-center justify-center hover:text-foreground ${
                hidden[id] ? 'text-foreground' : 'text-muted-foreground'
              }`}
              aria-label={hidden[id] ? t('layers.layerList.showInTheEditor') : t('layers.layerList.hideInTheEditorOnly')}
              title={hidden[id] ? t('layers.layerList.showInTheEditor') : t('layers.layerList.hideInTheEditorOnly')}
              onClick={() => toggleHidden(id)}
            >
              {hidden[id] ? (
                <EyeOff aria-hidden className="size-3" />
              ) : (
                <Eye aria-hidden className="size-3" />
              )}
            </button>
            {slot && crowded ? (
              <div className="basis-full pl-9">
                <SlotChips slot={slot} size="sm" wrap dropOf={(page) => pageDrop(id, page, rowState)} />
              </div>
            ) : null}
          </div>
            {open ? (
              <div className="ml-3 border-l border-violet-500/40 pl-1">
                {widget.type === 'slot' ? (
                  <SlotPages slot={widget} slotId={id} {...rowState} />
                ) : (
                  <LayerList widgets={childrenOf(widget)} {...rowState} />
                )}
              </div>
            ) : null}
          </div>
        )
      })}
    </>
  )
}
