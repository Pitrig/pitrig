import { useMemo } from 'react'

import { descendantsOf, pagesOf, widgetsOf } from '@shared/configuration-access'
import type { DeviceConfiguration } from '@shared/device'

import { findWidget } from '../dashboard-editor'
import { type PreviewLayer, visibleSlotPage } from './canvas-geometry'
import type { CanvasContext } from './gestures/canvas-gesture-context'
import { openedChain } from './opened-chain'
import { authoredStyleOf } from './values/preview-values'

export function useHiddenLayers(
  layers: readonly PreviewLayer[],
  hidden: Record<string, boolean>
): Record<string, boolean> {
  return useMemo(() => {
    const effective: Record<string, boolean> = { ...hidden }
    for (const layer of layers) {
      const id = layer.configuration.id
      if (id === undefined || layer.parentId === undefined) continue
      if (effective[layer.parentId]) effective[id] = true
    }
    return effective
  }, [layers, hidden])
}

function showsNothing(layer: PreviewLayer, slotPage: Record<string, number>): boolean {
  if (layer.configuration.type !== 'slot') return false
  const page = pagesOf(layer.configuration)[visibleSlotPage(layer.configuration, slotPage)]
  return page === undefined || widgetsOf(page).length === 0
}

export function unseenLayers(context: CanvasContext): {
  hidden: ReadonlySet<string>
  empty: ReadonlySet<string>
} {
  const { configuration, layers, slotPage, values, drillIn, selectedIds } = context
  const opened = [...selectedIds, ...(drillIn ? openedChain(configuration, drillIn) : [])]
  const hidden = new Set<string>()
  const empty = new Set<string>()
  for (const layer of layers) {
    const { configuration: widget, parentId } = layer
    const id = widget.id
    if (id === undefined || opened.includes(id)) continue
    const covered = parentId !== undefined && hidden.has(parentId)
    if (covered || values.styleFor(widget, authoredStyleOf(widget)).hidden) hidden.add(id)
    else if (showsNothing(layer, slotPage)) empty.add(id)
  }
  return { hidden, empty }
}

export function useOpenedSlot(
  configuration: DeviceConfiguration,
  drillIn: string | undefined,
  slotPage: Record<string, number>
): { isolated: string | undefined; opened: ReadonlySet<string> } {
  return useMemo(() => {
    const opened = drillIn ? findWidget(configuration, drillIn)?.widget : undefined
    if (opened?.type !== 'slot') return { isolated: undefined, opened: new Set<string>() }
    const page = pagesOf(opened)[visibleSlotPage(opened, slotPage)]
    return {
      isolated: drillIn,
      opened: new Set(
        (page ? widgetsOf(page).flatMap(descendantsOf) : [])
          .map((widget) => widget.id)
          .filter((id): id is string => id !== undefined)
      )
    }
  }, [configuration, drillIn, slotPage])
}
