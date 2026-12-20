import { useEffect } from 'react'

import { useDraftStore } from '@/features/device/draft/draft-store'
import { arrowStep, displayOf, movableSelection, nudge, resize } from './keyboard-geometry'
import { withEditGroup } from '@/features/device/edit-group'
import { deleteWidget, parentContainerId, useDashboardEditorStore } from '../dashboard-editor'
import { isTextEntry } from './keyboard'
import { runAcceleratorShortcut } from './accelerator-shortcuts'
import type { WidgetSelection } from '../dashboard-editor'

export function useEditorShortcuts(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return
    let nudging = false

    const endNudge = (): void => {
      if (!nudging) return
      nudging = false
      useDraftStore.getState().endEdit()
    }

    const onKeyDown = (event: KeyboardEvent): void => {
      if (isTextEntry(event.target) || event.defaultPrevented) return
      if (document.querySelector('[aria-modal="true"]')) return
      const store = useDraftStore.getState()
      const editor = useDashboardEditorStore.getState()
      const configuration = store.draft
      const selection = editor.selection
      const accelerator = event.metaKey || event.ctrlKey

      if (accelerator && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        if (event.shiftKey) store.redo()
        else store.undo()
        return
      }
      if (accelerator && event.key.toLowerCase() === 'y') {
        event.preventDefault()
        store.redo()
        return
      }
      if (!configuration) return
      const display = displayOf(configuration)

      if (accelerator && runAcceleratorShortcut(event, configuration, display)) return
      if (event.key === 'Escape') {
        if (editor.activeTool !== 'select') {
          editor.setActiveTool('select')
          return
        }
        const parent = parentContainerId(configuration, selection)
        if (editor.drillIn && selection?.type === 'widget' && selection.id === editor.drillIn) {
          editor.setDrillIn(parent)
          return
        }
        editor.select(parent ? { type: 'widget', id: parent } : undefined)
        return
      }
      const selected = editor.selectedIds
      if (selected.length === 0) return
      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault()
        withEditGroup(() => {
          for (const id of selected) deleteWidget({ type: 'widget', id })
        })
        editor.select(undefined)
        return
      }

      const step = arrowStep(event.key)
      if (!step || !display) return
      event.preventDefault()
      const movable = movableSelection(configuration, selected).filter((id) => !editor.locked[id])
      if (movable.length === 0) return
      if (!nudging) {
        nudging = true
        store.beginEdit()
      }
      const resizing = accelerator && event.altKey
      for (const id of movable) {
        const target: WidgetSelection = { type: 'widget', id }
        if (resizing) resize(target, configuration, display, step, event.shiftKey)
        else nudge(target, configuration, display, step, event.shiftKey)
      }
    }

    const onKeyUp = (event: KeyboardEvent): void => {
      if (arrowStep(event.key)) endNudge()
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', endNudge)
    return () => {
      endNudge()
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', endNudge)
    }
  }, [enabled])
}
