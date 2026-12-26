import { useEffect } from 'react'

import type { DeviceConfiguration } from '@shared/device'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { devicesOf } from './modules-document'
import { selectionNow, useModulesStore, type LayerSelection } from './modules-store'

export function useSelectionHistory(): void {
  useEffect(() => {
    const left = new WeakMap<DeviceConfiguration, LayerSelection>()
    return useDraftStore.subscribe(({ draft }, { draft: before }) => {
      if (draft === before) return
      if (before) left.set(before, selectionNow())
      const held = draft && left.get(draft)
      if (held?.output !== selectionNow().output) return
      const sprite = devicesOf(draft)[held.output]?.sprites?.[held.sprite]
      useModulesStore.getState().restoreSelection(held, sprite?.palette?.length)
    })
  }, [])
}
