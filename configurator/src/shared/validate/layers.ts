import {
  MAXIMUM_SHARED_LAYERS,
  type SharedLayerConfiguration
} from '../configuration-schema'
import { t } from '../ui-text'

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function findLayerScreensError(
  layer: SharedLayerConfiguration,
  id: string,
  screenIds: readonly (string | undefined)[],
  display: { width: number; height: number } | undefined
): string | undefined {
  const screens = layer.screens
  if (!Array.isArray(screens) || screens.length === 0) {
    return t('validation.sharedLayers.noScreens', { id })
  }
  const named = new Set<string>()
  for (const entry of screens) {
    if (!isObject(entry) || typeof entry.screen !== 'string' || !screenIds.includes(entry.screen)) {
      const screen = isObject(entry) ? String(entry.screen ?? '') : ''
      return t('validation.sharedLayers.unknownScreen', { id, screen })
    }
    if (named.has(entry.screen)) {
      return t('validation.sharedLayers.screenTwice', { id, screen: entry.screen })
    }
    named.add(entry.screen)
    const x = entry.x ?? 0
    const y = entry.y ?? 0
    if (!Number.isInteger(x) || !Number.isInteger(y)) {
      return t('validation.sharedLayers.offsetOffDisplay', { id, screen: entry.screen })
    }
    if (display && (Math.abs(x as number) >= display.width || Math.abs(y as number) >= display.height)) {
      return t('validation.sharedLayers.offsetOffDisplay', { id, screen: entry.screen })
    }
  }
  return undefined
}

export function findSharedLayerError(
  layers: unknown,
  screenIds: readonly (string | undefined)[],
  display: { width: number; height: number } | undefined
): string | undefined {
  if (layers === undefined) return undefined
  if (!Array.isArray(layers)) return t('validation.sharedLayers.mustBeAnArray')
  if (layers.length > MAXIMUM_SHARED_LAYERS) {
    return t('validation.sharedLayers.tooMany', { maximum: MAXIMUM_SHARED_LAYERS, length: layers.length })
  }
  const ids = new Set<string>()
  for (const [index, layer] of layers.entries()) {
    if (!isObject(layer)) {
      return t('validation.schemaKeys.hereMustBeAnObject', { here: `dashboard.shared_layers[${index}]` })
    }
    const id = (layer as SharedLayerConfiguration).id
    if (typeof id !== 'string' || id === '') {
      return t('validation.sharedLayers.needsId', { number: index + 1 })
    }
    if (ids.has(id)) return t('validation.sharedLayers.duplicateId', { id: JSON.stringify(id) })
    if (screenIds.includes(id)) return t('validation.sharedLayers.idIsScreen', { id: JSON.stringify(id) })
    ids.add(id)
    const screensError = findLayerScreensError(layer as SharedLayerConfiguration, id, screenIds, display)
    if (screensError) return screensError
  }
  return undefined
}
