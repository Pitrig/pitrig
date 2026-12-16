import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, type LucideIcon } from 'lucide-react'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { withEditGroup } from '@/features/device/edit-group'
import { widgetsOf } from '@shared/configuration-access'
import { BOARD_PROFILES } from '@shared/device'
import { ContextMenu } from './preview/ContextMenu'
import { widgetMenuEntries } from './preview/menu-entries'
import { visibleSlotPage } from './preview/canvas-geometry'
import { useSlotPeekStore } from './preview/slot-peek-store'
import {
  type StackMove,
  ancestorsOf,
  findWidget,
  restackOrder,
  restackWidget,
  slotPagesAt,
  useDashboardEditorStore
} from './dashboard-editor'
import { LayerList } from './layers/LayerList'
import { SlotsFooter } from './layers/SlotsFooter'
import { SlotsToggle } from './layers/SlotsToggle'
import { slotsOf, useActiveSurface } from './layers/slots-of-surface'
import { useLayerOpenStore } from './layers/layer-open-store'
import { matchesQuery } from './layers/layer-filter'
import type { Dragged, DropTarget } from './layers/layer-row-state'
import { t } from '@shared/ui-text'

export function LayersPanel(): React.JSX.Element {
  const draft = useDraftStore((state) => state.draft)
  const selectedIds = useDashboardEditorStore((state) => state.selectedIds)
  const selection = useDashboardEditorStore((state) => state.selection)
  const [dragged, setDragged] = useState<Dragged>()
  const [renaming, setRenaming] = useState<string>()
  const [dropTarget, setDropTarget] = useState<DropTarget>()
  const [menu, setMenu] = useState<{ x: number; y: number; id: string }>()
  const body = useRef<HTMLDivElement>(null)
  const query = useLayerOpenStore((state) => state.query)
  const setQuery = useLayerOpenStore((state) => state.setQuery)
  const slotsOnly = useLayerOpenStore((state) => state.slotsOnly)

  const screen = useActiveSurface(draft)
  const slots = slotsOf(screen)
  const filtering = slotsOnly && slots.length > 0
  const widgets = filtering ? slots : widgetsOf(screen)

  useEffect(() => clearOutline, [])

  const primary = selection?.type === 'widget' ? selection.id : undefined
  useEffect(() => {
    if (!primary) return
    const configuration = useDraftStore.getState().draft
    const location = findWidget(configuration, primary)
    if (location) {
      useLayerOpenStore.getState().open(
        ancestorsOf(configuration, location)
          .map((ancestor) => ancestor.id)
          .filter((id): id is string => id !== undefined)
      )
      revealSlotPages(slotPagesAt(configuration, location))
    }
    const frame = requestAnimationFrame(() => {
      body.current
        ?.querySelector(`[data-layer-id="${CSS.escape(primary)}"]`)
        ?.scrollIntoView({ block: 'nearest' })
    })
    return () => cancelAnimationFrame(frame)
  }, [primary])

  const openMenu = (event: React.MouseEvent, id: string): void => {
    event.preventDefault()
    if (!selectedIds.includes(id)) {
      useDashboardEditorStore.getState().select({ type: 'widget', id })
    }
    setMenu({ x: event.clientX, y: event.clientY, id })
  }

  const rowProps = {
    dragged,
    setDragged,
    renaming,
    setRenaming,
    dropTarget,
    setDropTarget,
    openMenu
  }
  const display = draft ? BOARD_PROFILES[draft.board]?.display : undefined

  return (
    <Card className="flex h-full min-h-0 flex-col">
      <CardHeader className="flex-none px-3 py-2">
        <CardTitle className="sr-only">{t('modules.effectList.layers')}</CardTitle>
        <div className="flex items-center gap-1.5 text-xs">
          <input
            type="search"
            value={query}
            aria-label={t('layers.panel.findALayer')}
            placeholder={t('layers.panel.findALayer')}
            className="h-7 min-w-0 flex-1 rounded-md border bg-transparent px-2"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Escape' || query === '') return
              event.stopPropagation()
              setQuery('')
            }}
          />
          <SlotsToggle labelClass="sr-only" />
          <div className="flex flex-none items-center gap-0.5">
            {STACK_BUTTONS.map(({ move, icon: Icon, title }) => (
              <button
                key={move}
                type="button"
                title={title}
                aria-label={title}
                disabled={selectedIds.length === 0}
                className="flex size-7 items-center justify-center rounded-md border text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
                onClick={() =>
                  withEditGroup(() => {
                    for (const id of restackOrder(draft, selectedIds, move)) {
                      restackWidget(id, move)
                    }
                  })
                }
              >
                <Icon aria-hidden className="size-3.5" />
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col px-3 pb-2 text-xs">
        <div
          ref={body}
          className="min-h-0 flex-1 space-y-px overflow-y-auto overscroll-contain"
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setDropTarget(undefined)
            }
          }}
        >
          {widgets.length === 0 ? (
            <p className="text-muted-foreground">{t('dashboard.layersPanel.noWidgetsYet')}</p>
          ) : null}
          {widgets.length > 0 && !widgets.some((widget) => matchesQuery(widget, query)) ? (
            <p role="status" className="text-muted-foreground">{t('layers.panel.noLayerFound')}</p>
          ) : null}
          <div className="space-y-px" onPointerLeave={clearOutline}>
            <LayerList widgets={widgets} flat={filtering} {...rowProps} />
          </div>
          {filtering ? <SlotsFooter /> : null}
        </div>
        {menu && display ? (
          <ContextMenu
            x={menu.x}
            y={menu.y}
            entries={widgetMenuEntries(menu.id, display, {
              onRename: () => setRenaming(menu.id)
            })}
            onClose={() => setMenu(undefined)}
          />
        ) : null}
        {widgets.length > 0 && !filtering ? (
          <p className="flex-none pt-1 text-muted-foreground">
            {t('dashboard.layersPanel.hidingAndLockingApplyTo')}
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}

function revealSlotPages(shown: { slot: string; page: number }[]): void {
  for (const { slot, page } of shown) {
    const { slotPage, setSlotPage } = useDashboardEditorStore.getState()
    const widget = findWidget(useDraftStore.getState().draft, slot)?.widget
    if (widget?.type === 'slot' && visibleSlotPage(widget, slotPage) !== page) setSlotPage(slot, page)
  }
}

function clearOutline(): void {
  useSlotPeekStore.getState().hover(undefined)
}

const STACK_BUTTONS: { move: StackMove; icon: LucideIcon; title: string }[] = [
  { move: 'front', icon: ArrowUpToLine, title: t('dashboard.layersPanel.bringToFrontCmdCtrl') },
  { move: 'forward', icon: ArrowUp, title: t('dashboard.layersPanel.bringForwardAltCmdCtrl') },
  { move: 'backward', icon: ArrowDown, title: t('dashboard.layersPanel.sendBackwardAltCmdCtrl') },
  { move: 'back', icon: ArrowDownToLine, title: t('dashboard.layersPanel.sendToBackCmdCtrl') }
]
