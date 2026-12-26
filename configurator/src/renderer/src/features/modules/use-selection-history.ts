import { useEffect } from 'react'

import type { DeviceConfiguration } from '@shared/device'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { devicesOf } from './modules-document'
import { selectionNow, useModulesStore, type LayerSelection } from './modules-store'
import { useProfileView, type ProfileView } from './profiles/profile-view'

interface PageView {
  layers: LayerSelection
  profile: ProfileView
}

export function useSelectionHistory(): void {
  useEffect(() => {
    const left = new WeakMap<DeviceConfiguration, PageView>()
    return useDraftStore.subscribe(({ draft }, { draft: before }) => {
      if (draft === before) return
      if (before) left.set(before, { layers: selectionNow(), profile: useProfileView.getState() })
      const held = draft && left.get(draft)
      if (!held) return
      useProfileView.setState(held.profile)
      const { layers } = held
      if (layers.output !== selectionNow().output) return
      const sprite = devicesOf(draft)[layers.output]?.sprites?.[layers.sprite]
      useModulesStore.getState().restoreSelection(layers, sprite?.palette?.length)
    })
  }, [])
}
