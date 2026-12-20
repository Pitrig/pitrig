import { Maximize2, Minus, Plus, Scan } from 'lucide-react'

import type { DisplayDescriptor } from '@shared/device'
import { MAXIMUM_ZOOM, MINIMUM_ZOOM, absolutePlacement, useDashboardEditorStore } from '../dashboard-editor'
import { clamp } from '../editor/placement'
import { MAXIMUM_GRID_PX, MAXIMUM_TOLERANCE_PX, MINIMUM_GRID_PX, MINIMUM_TOLERANCE_PX, resolveGridSize, useSnapStore } from '../editor/snap-store'
import { NumberInput } from '@/components/form/number-input'
import { BoardPicker } from './BoardPicker'
import { useSampleValuesStore } from './values/sample-values-store'
import { telemetryIsCurrent, useSlowRevision } from '@/features/telemetry/live-telemetry'
import { type Placement, clampPan, viewForBox } from './canvas-geometry'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { t } from '@shared/ui-text'

const COMPACT_FIELD = 'h-6 rounded-md border bg-transparent px-1'

export function CanvasStatusBar({ display }: { display: DisplayDescriptor }): React.JSX.Element {
  const view = useDashboardEditorStore((state) => state.view)
  const setView = useDashboardEditorStore((state) => state.setView)
  const selection = useDashboardEditorStore((state) => state.selection)
  const selectedIds = useDashboardEditorStore((state) => state.selectedIds)
  const configuration = useDraftStore((state) => state.draft)
  const snap = useSnapStore()
  const gridSize = resolveGridSize(snap, display)
  const box =
    selection?.type === 'widget' ? absolutePlacement(configuration, selection.id) : undefined

  const sampled = useSampleValuesStore((state) => state.enabled)
  const setSampled = useSampleValuesStore((state) => state.setEnabled)
  useSlowRevision()
  const live = telemetryIsCurrent()

  const zoomTo = (zoom: number): void => {
    const next = clamp(zoom, MINIMUM_ZOOM, MAXIMUM_ZOOM)
    setView({ zoom: next, ...clampPan(view, display, next) })
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t px-1 pt-2 text-xs text-muted-foreground">
      <div className="flex items-center gap-1">
        <IconButton title={t('canvas.canvasStatusBar.zoomOut')} onClick={() => zoomTo(view.zoom * 0.8)}>
          <Minus className="size-3" aria-hidden />
        </IconButton>
        <NumberInput
          ariaLabel={t('canvas.canvasStatusBar.zoom')}
          min={Math.round(MINIMUM_ZOOM * 100)}
          max={Math.round(MAXIMUM_ZOOM * 100)}
          step={5}
          value={Math.round(view.zoom * 100)}
          className={`${COMPACT_FIELD} w-14 text-right`}
          limitAbove
          commitOnEnter
          onChange={(percent) => zoomTo(percent / 100)}
        />
        <span>%</span>
        <IconButton title={t('canvas.canvasStatusBar.zoomIn')} onClick={() => zoomTo(view.zoom * 1.25)}>
          <Plus className="size-3" aria-hidden />
        </IconButton>
        <IconButton
          title={t('canvas.canvasStatusBar.fitTheWholeDisplayCmd')}
          onClick={() => setView({ zoom: 1, panX: 0, panY: 0 })}
        >
          <Maximize2 className="size-3" aria-hidden />
        </IconButton>
        <IconButton
          title={t('canvas.canvasStatusBar.zoomToTheSelectionShift')}
          disabled={!box}
          onClick={() =>
            box &&
            setView(viewForBox(box, display, { minimum: MINIMUM_ZOOM, maximum: MAXIMUM_ZOOM }))
          }
        >
          <Scan className="size-3" aria-hidden />
        </IconButton>
      </div>

      <span className="h-4 w-px bg-border" />

      <label className="flex items-center gap-1" title={t('canvas.canvasStatusBar.snapToAFixedStep')}>
        <input
          type="checkbox"
          checked={snap.snapToGrid}
          onChange={(event) => snap.setSnap({ snapToGrid: event.target.checked })}
        />
        {t('canvas.canvasStatusBar.grid')}</label>
      <NumberInput
        ariaLabel={t('canvas.canvasStatusBar.gridStep')}
        min={MINIMUM_GRID_PX}
        max={MAXIMUM_GRID_PX}
        value={gridSize}
        disabled={!snap.snapToGrid}
        title={
          snap.gridSize === undefined
            ? t('canvas.canvasStatusBar.gridSizePxChosenForThis', { gridSize: gridSize })
            : t('canvas.canvasStatusBar.gridSizePx', { gridSize: gridSize })
        }
        className={`${COMPACT_FIELD} w-12 disabled:opacity-40`}
        limitAbove
        onChange={(next) => snap.setSnap({ gridSize: next })}
      />
      <label
        className="flex items-center gap-1"
        title={t('canvas.canvasStatusBar.lineUpWithTheEdges')}
      >
        <input
          type="checkbox"
          checked={snap.snapToWidgets}
          onChange={(event) => snap.setSnap({ snapToWidgets: event.target.checked })}
        />
        {t('templates.widgetSection.widgets')}</label>
      <label
        className="flex items-center gap-1"
        title={t('canvas.canvasStatusBar.repeatAGapTheRow')}
      >
        <input
          type="checkbox"
          checked={snap.snapToSpacing}
          onChange={(event) => snap.setSnap({ snapToSpacing: event.target.checked })}
        />
        {t('canvas.canvasStatusBar.gaps')}</label>
      <label className="flex items-center gap-1" title={t('canvas.canvasStatusBar.howCloseABoxHas')}>
        {t('canvas.canvasStatusBar.reach')}<NumberInput
          ariaLabel={t('canvas.canvasStatusBar.snapReach')}
          min={MINIMUM_TOLERANCE_PX}
          max={MAXIMUM_TOLERANCE_PX}
          value={snap.tolerancePx}
          className={`${COMPACT_FIELD} w-12`}
          limitAbove
          onChange={(next) => snap.setSnap({ tolerancePx: next })}
        />
      </label>

      <span className="h-4 w-px bg-border" />

      <label
        className="flex items-center gap-1"
        title={t('canvas.canvasStatusBar.resizingAWidgetScalesWhat')}
      >
        <input
          type="checkbox"
          checked={snap.scaleContents}
          onChange={() => snap.toggleScaleContents()}
        />
        {t('canvas.canvasStatusBar.scaleContents')}</label>

      <span className="h-4 w-px bg-border" />

      <label
        className="flex items-center gap-1"
        title={live ? t('canvas.canvasStatusBar.liveValuesTitle') : t('canvas.canvasStatusBar.sampleValuesTitle')}
      >
        <input
          type="checkbox"
          checked={live || sampled}
          disabled={live}
          onChange={(event) => setSampled(event.target.checked)}
        />
        <span className="grid">
          <span className={`col-start-1 row-start-1 ${live ? 'invisible' : ''}`}>{t('canvas.canvasStatusBar.sampleValues')}</span>
          <span className={`col-start-1 row-start-1 ${live ? '' : 'invisible'}`} aria-hidden={!live}>{t('canvas.canvasStatusBar.liveValues')}</span>
        </span>
      </label>

      <span className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-1">
        <span className="w-40 flex-none truncate text-right tabular-nums @max-[34rem]/preview:hidden" title={box ? describeBox(box, selectedIds.length) : undefined}>
          {box ? `${selectedIds.length > 1 ? `${selectedIds.length} · ` : ''}${box.x}, ${box.y} · ${box.width} × ${box.height}` : null}
        </span>
        <BoardPicker />
      </span>
    </div>
  )
}

function describeBox(box: Placement, count: number): string {
  const { x, y, width, height } = box
  const place = t('canvas.canvasStatusBar.xXYYW', { x, y, width, height })
  return count > 1 ? `${t('canvas.canvasStatusBar.lengthSelected', { length: count })}${place}` : place
}

function IconButton({
  title,
  disabled,
  onClick,
  children
}: {
  title: string
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      className="flex size-6 items-center justify-center rounded-md border hover:bg-muted disabled:opacity-40"
      onClick={onClick}
    >
      {children}
    </button>
  )
}
