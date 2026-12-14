import { useEffect } from 'react'

import { useDeviceStore } from '@/features/device/device-store'
import { isTextEntry } from '@/features/configuration/editor/keyboard'
import { duplicateEffects, removeEffects } from './layers/layer-commands'
import { useModulesStore } from './modules-store'

export interface ShortcutScope {
  history: boolean
  layers: boolean
}

function layerKey(output: number, event: KeyboardEvent, accelerator: boolean): void {
  const key = event.key.toLowerCase()
  const modules = useModulesStore.getState()
  if (key === 'escape' && modules.pickMode) {
    modules.setPickMode(false)
    return
  }
  if (modules.picked.length === 0) return
  if (key === 'escape') {
    modules.selectEffect(-1)
    return
  }
  if (key === 'delete' || key === 'backspace') {
    event.preventDefault()
    removeEffects(output, modules.picked)
    modules.clearPreview(output)
    modules.selectEffect(-1)
    return
  }
  if (accelerator && key === 'd') {
    event.preventDefault()
    const copies = duplicateEffects(output, modules.picked)
    if (copies.length > 0) modules.pickEffects(copies)
    modules.clearPreview(output)
  }
}

function historyKey(event: KeyboardEvent, accelerator: boolean): boolean {
  const key = event.key.toLowerCase()
  const draft = useDeviceStore.getState()
  if (accelerator && key === 'z') {
    event.preventDefault()
    if (event.shiftKey) draft.redo()
    else draft.undo()
    return true
  }
  if (accelerator && key === 'y') {
    event.preventDefault()
    draft.redo()
    return true
  }
  return false
}

export function useModulesShortcuts(output: number, scope: ShortcutScope): void {
  const { history, layers } = scope
  useEffect(() => {
    if (!history && !layers) return undefined
    const onKeyDown = (event: KeyboardEvent): void => {
      if (isTextEntry(event.target) || event.defaultPrevented) return
      if (document.querySelector('[aria-modal="true"]')) return
      const accelerator = event.metaKey || event.ctrlKey
      if (history && historyKey(event, accelerator)) return
      if (layers) layerKey(output, event, accelerator)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [history, layers, output])
}
