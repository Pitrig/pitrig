import { useEffect } from 'react'

import type { HardwareDeviceConfiguration } from '@shared/configuration-schema'
import { useModulesStore } from './modules-store'

export function useSelectionGuard(device: HardwareDeviceConfiguration | undefined): void {
  const effects = (device?.effects ?? []).length
  const sprites = (device?.sprites ?? []).length
  const effect = useModulesStore((state) => state.effect)
  const picked = useModulesStore((state) => state.picked)
  const sprite = useModulesStore((state) => state.sprite)
  const group = useModulesStore((state) => state.group)
  const isGroupGone =
    group !== undefined && !device?.effects?.some((effect) => effect.group === group)
  const selectGroup = useModulesStore((state) => state.selectGroup)
  const selectEffect = useModulesStore((state) => state.selectEffect)
  const selectSprite = useModulesStore((state) => state.selectSprite)

  useEffect(() => {
    if (effect >= effects || picked.some((index) => index >= effects)) selectEffect(-1)
  }, [effect, effects, picked, selectEffect])

  useEffect(() => {
    if (sprite >= sprites) selectSprite(-1)
  }, [sprite, sprites, selectSprite])

  useEffect(() => {
    if (isGroupGone) selectGroup(undefined)
  }, [isGroupGone, selectGroup])
}
