import { cssColor } from '@shared/color-alpha'
import { useMemo } from 'react'
import { layersOf, layersOnScreen, screensOf, type WidgetSurface } from '@shared/configuration-access'
import { type DeviceConfiguration } from '@shared/device'
import { type PreviewLayer } from './canvas-geometry'
import { flattenScreen } from './preview-layers'
import { SCREEN_BACKGROUND } from './preview-theme'

export interface CanvasSurface {
  surface: WidgetSurface | undefined
  background: string
  backdrop: PreviewLayer[]
  overlay: PreviewLayer[]
}

export function screenWithLayers(
  configuration: DeviceConfiguration | undefined,
  screenId: string | undefined,
  slotPage: Record<string, number>,
  background: string
): PreviewLayer[] {
  return layersOnScreen(configuration, screenId).flatMap(({ layer, x, y }) =>
    flattenScreen(layer, slotPage, background, { x, y })
  )
}

export function useCanvasSurface(
  configuration: DeviceConfiguration,
  screenIndex: number,
  layerIndex: number | undefined,
  slotPage: Record<string, number>
): CanvasSurface {
  return useMemo(() => {
    const screens = screensOf(configuration)
    const layer = layerIndex === undefined ? undefined : layersOf(configuration)[layerIndex]
    if (!layer) {
      const screen = screens[screenIndex]
      const background = cssColor(screen?.background_color ?? SCREEN_BACKGROUND) as string
      return {
        surface: screen,
        background,
        backdrop: [],
        overlay: screenWithLayers(configuration, screen?.id, slotPage, background)
      }
    }
    const entries = layer.screens ?? []
    const entry = entries.find((candidate) => !candidate.x && !candidate.y) ?? entries[0]
    const screen = screens.find((candidate) => candidate.id === entry?.screen)
    const background = cssColor(screen?.background_color ?? SCREEN_BACKGROUND) as string
    const origin = { x: -(entry?.x ?? 0), y: -(entry?.y ?? 0) }
    return {
      surface: layer,
      background,
      backdrop: flattenScreen(screen, slotPage, background, origin),
      overlay: []
    }
  }, [configuration, screenIndex, layerIndex, slotPage])
}
