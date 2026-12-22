import { screensOf } from '@shared/configuration-access'
import type { DeviceConfiguration } from '@shared/device'
import { withEditGroup } from '@/features/device/edit-group'
import {
  absolutePlacement,
  copySelection,
  duplicateSelection,
  wrapInShape,
  pasteWidget,
  parentContainerId,
  restackOrder,
  restackWidget,
  selectAll,
  selectedWidget,
  unwrapShape,
  useDashboardEditorStore
} from '../dashboard-editor'
import type { WidgetSelection } from '../dashboard-editor'
import { clampPan, viewForBox } from '../preview/canvas-geometry'
import type { displayOf } from './keyboard-geometry'
import { shortcutKey } from './keyboard'
import { clamp } from './placement'
import { useSnapStore } from './snap-store'
import { MAXIMUM_ZOOM, MINIMUM_ZOOM } from './store'
import { copyStyle, pasteStyle } from './widget-style'

interface Shortcut {
  event: KeyboardEvent
  key: string
  configuration: DeviceConfiguration
  display: ReturnType<typeof displayOf>
}

export function runAcceleratorShortcut(
  event: KeyboardEvent,
  configuration: DeviceConfiguration,
  display: ReturnType<typeof displayOf>
): boolean {
  const shortcut: Shortcut = { event, key: shortcutKey(event), configuration, display }
  const run =
    styleShortcut(shortcut) ??
    selectionShortcut(shortcut) ??
    arrangeShortcut(shortcut) ??
    viewShortcut(shortcut)
  if (!run) return false
  event.preventDefault()
  run()
  return true
}

function styleShortcut({ event, key, configuration }: Shortcut): (() => void) | undefined {
  if (!event.altKey) return undefined
  const { selection, selectedIds } = useDashboardEditorStore.getState()
  const letter = /^[a-z]$/.test(key) ? key : event.code.slice(-1).toLowerCase()
  if (letter === 'c') return () => void copyStyle(selectedWidget(configuration, selection))
  if (letter === 'v') return () => void pasteStyle(selectedIds)
  return undefined
}

function selectionShortcut({
  event,
  key,
  configuration,
  display
}: Shortcut): (() => void) | undefined {
  const { selectedIds } = useDashboardEditorStore.getState()
  if (!event.shiftKey && !event.altKey && key === 'l') return toggleSelectionLock
  if (key === 'c' && !event.shiftKey) return () => copySelection(selectedIds)
  if (key === 'v') {
    return () => {
      if (display) void pasteWidget(display).then(selectIfAdded)
    }
  }
  if (key === 'd') {
    return () => {
      if (display) duplicateSelection(selectedIds, display)
    }
  }
  if (key === 'a') return () => selectAll(configuration)
  return undefined
}

function arrangeShortcut({ event, key, configuration }: Shortcut): (() => void) | undefined {
  const { select, selectedIds } = useDashboardEditorStore.getState()
  if (key === 'g' && event.shiftKey) return () => releaseSelection(configuration)
  if (key === 'g') {
    return () => {
      const created = wrapInShape(selectedIds)
      if (created) select({ type: 'widget', id: created })
    }
  }
  if (key !== ']' && key !== '[') return undefined
  const forward = key === ']'
  const single = forward ? 'forward' : 'backward'
  const move = event.altKey ? single : forward ? 'front' : 'back'
  return () =>
    withEditGroup(() => {
      for (const id of restackOrder(configuration, selectedIds, move)) restackWidget(id, move)
    })
}

function releaseSelection(configuration: DeviceConfiguration): void {
  const { selection, selectMany } = useDashboardEditorStore.getState()
  const target =
    selection?.type === 'widget' && selectedWidget(configuration, selection)?.type === 'shape'
      ? selection.id
      : parentContainerId(configuration, selection)
  if (!target) return
  const released = unwrapShape(target)
  if (released.length > 0) selectMany(released)
}

function viewShortcut(shortcut: Shortcut): (() => void) | undefined {
  const { event, key, configuration } = shortcut
  if (key === 'c' && event.shiftKey) return () => useSnapStore.getState().toggleScaleContents()
  if (key === '8' || key === '9') return () => showScreen(Number(key), configuration)
  if (key === '0') return () => resetView(shortcut)
  if (key === '=') return () => zoomBy(1.25, shortcut)
  if (key === '-') return () => zoomBy(0.8, shortcut)
  return undefined
}

function showScreen(position: number, configuration: DeviceConfiguration): void {
  const last = screensOf(configuration).length - 1
  if (last >= 0) useDashboardEditorStore.getState().setActiveScreen(Math.min(position - 1, last))
}

function resetView({ event, configuration, display }: Shortcut): void {
  const { selection, setView } = useDashboardEditorStore.getState()
  const box =
    event.shiftKey && display && selection?.type === 'widget'
      ? absolutePlacement(configuration, selection.id)
      : undefined
  setView(
    box && display
      ? viewForBox(box, display, { minimum: MINIMUM_ZOOM, maximum: MAXIMUM_ZOOM })
      : { zoom: 1, panX: 0, panY: 0 }
  )
}

function zoomBy(factor: number, { display }: Shortcut): void {
  if (!display) return
  const { view, setView } = useDashboardEditorStore.getState()
  const zoom = clamp(view.zoom * factor, MINIMUM_ZOOM, MAXIMUM_ZOOM)
  setView({ zoom, ...clampPan(view, display, zoom) })
}

function selectIfAdded(added: WidgetSelection | undefined): void {
  if (added) useDashboardEditorStore.getState().select(added)
}

function toggleSelectionLock(): void {
  const editor = useDashboardEditorStore.getState()
  const ids = editor.selectedIds
  const lock = ids.some((id) => !editor.locked[id])
  for (const id of ids) {
    if (Boolean(editor.locked[id]) !== lock) editor.toggleLocked(id)
  }
}
