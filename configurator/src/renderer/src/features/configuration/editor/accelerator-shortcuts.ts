import { screenWidgetsOf, screensOf } from '@shared/configuration-access'
import type { DeviceConfiguration } from '@shared/device'
import { withEditGroup } from '@/features/device/edit-group'
import {
  absolutePlacement,
  activeScreen,
  copyWidget,
  duplicateWidget,
  wrapInShape,
  pasteWidget,
  parentContainerId,
  restackOrder,
  restackWidget,
  selectedWidget,
  unwrapShape,
  useDashboardEditorStore
} from '../dashboard-editor'
import type { WidgetSelection } from '../dashboard-editor'
import { clampPan, viewForBox } from '../preview/canvas-geometry'
import type { displayOf } from './keyboard-geometry'
import { clamp } from './placement'
import { useSnapStore } from './snap-store'
import { MAXIMUM_ZOOM, MINIMUM_ZOOM } from './store'
import { copyStyle, pasteStyle } from './widget-style'

export function runAcceleratorShortcut(
  event: KeyboardEvent,
  configuration: DeviceConfiguration,
  display: ReturnType<typeof displayOf>
): boolean {
  const editor = useDashboardEditorStore.getState()
  const selection = editor.selection
  if (event.altKey && event.code === 'KeyC') {
    event.preventDefault()
    copyStyle(selectedWidget(configuration, selection))
    return true
  }
  if (event.altKey && event.code === 'KeyV') {
    event.preventDefault()
    pasteStyle(editor.selectedIds)
    return true
  }
  if (!event.shiftKey && !event.altKey && event.code === 'KeyL') {
    event.preventDefault()
    toggleSelectionLock()
    return true
  }
  if (!event.shiftKey && event.key.toLowerCase() === 'c') {
    event.preventDefault()
    void copyWidget(configuration, selection)
    return true
  }
  if (event.key.toLowerCase() === 'v') {
    event.preventDefault()
    if (display) void pasteWidget(display).then(selectIfAdded)
    return true
  }
  if (event.key.toLowerCase() === 'd') {
    event.preventDefault()
    if (display && selection) selectIfAdded(duplicateWidget(selection, display))
    return true
  }
  if (event.key.toLowerCase() === 'a') {
    event.preventDefault()
    editor.selectMany(
      screenWidgetsOf(activeScreen(configuration))
        .map((widget) => widget.id)
        .filter((id): id is string => Boolean(id))
        .filter((id) => !editor.hidden[id])
    )
    return true
  }
  if (event.key.toLowerCase() === 'g') {
    event.preventDefault()
    if (event.shiftKey) {
      const target =
        selection?.type === 'widget' && selectedWidget(configuration, selection)?.type === 'shape'
          ? selection.id
          : parentContainerId(configuration, selection)
      if (target) {
        const released = unwrapShape(target)
        if (released.length > 0) editor.selectMany(released)
      }
      return true
    }
    const created = wrapInShape(editor.selectedIds)
    if (created) editor.select({ type: 'widget', id: created })
    return true
  }
  if (event.key === ']' || event.key === '[') {
    event.preventDefault()
    const forward = event.key === ']'
    const move = event.altKey
      ? forward
        ? 'forward'
        : 'backward'
      : forward
        ? 'front'
        : 'back'
    withEditGroup(() => {
      for (const id of restackOrder(configuration, editor.selectedIds, move)) {
        restackWidget(id, move)
      }
    })
    return true
  }
  if (/^[1-9]$/.test(event.key)) {
    event.preventDefault()
    const screens = screensOf(configuration).length
    if (screens > 0) editor.setActiveScreen(Math.min(Number(event.key) - 1, screens - 1))
    return true
  }
  if (event.shiftKey && event.key.toLowerCase() === 'c') {
    event.preventDefault()
    useSnapStore.getState().toggleScaleContents()
    return true
  }
  if (event.key === '0' || event.key === '=' || event.key === '-') {
    event.preventDefault()
    if (event.key === '0') {
      const box =
        event.shiftKey && display && selection?.type === 'widget'
          ? absolutePlacement(configuration, selection.id)
          : undefined
      editor.setView(
        box && display
          ? viewForBox(box, display, { minimum: MINIMUM_ZOOM, maximum: MAXIMUM_ZOOM })
          : { zoom: 1, panX: 0, panY: 0 }
      )
      return true
    }
    if (!display) return true
    const zoom = clamp(
      editor.view.zoom * (event.key === '=' ? 1.25 : 0.8),
      MINIMUM_ZOOM,
      MAXIMUM_ZOOM
    )
    editor.setView({ zoom, ...clampPan(editor.view, display, zoom) })
    return true
  }
  return false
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
