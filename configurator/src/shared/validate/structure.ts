import {
  MAXIMUM_ACTIONS,
  MAXIMUM_NESTING_DEPTH,
  MAXIMUM_SCREENS,
  MAXIMUM_WIDGETS_PER_CONTAINER,
  MAXIMUM_WIDGETS_PER_LAYER,
  MAXIMUM_WIDGETS_PER_SCREEN,
  SCREEN_TRANSITION_VALUES,
  VALUE_SMOOTHING_VALUES,
  type ApplicationConfiguration,
  type DashboardConfiguration,
  type ScreenConfiguration,
  type WidgetConfiguration
} from '../configuration-schema'
import {
  WIDGET_POOL_CAPACITIES,
  layersOf,
  pagesOf,
  widgetsOf,
  type WidgetParent
} from '../configuration-access'
import { BOARD_PROFILES, type PitrigBoardId } from '../device'
import {
  countTextLapTimers,
  findActionError,
  findModifierError,
  findSlotError
} from './widget-rules'
import { badBoolean, badColors, badEnum, widgetLabel, type UnknownNames } from './values'
import { findWidgetGeometryError } from './widget-geometry'
import { findWidgetValueError } from './widget-values'
import { findSharedLayerError } from './layers'
import { t } from '../ui-text'

export interface ProblemSite {
  widgetId?: string
}

function boardDisplay(
  configuration: ApplicationConfiguration
): { width: number; height: number } | undefined {
  const board = configuration.board as PitrigBoardId | undefined
  return board ? BOARD_PROFILES[board]?.display : undefined
}

function firstDuplicate(ids: readonly (string | undefined)[]): string | undefined {
  const seen = new Set<string>()
  for (const id of ids) {
    if (typeof id !== 'string' || id === '') continue
    if (seen.has(id)) return id
    seen.add(id)
  }
  return undefined
}

function findDashboardError(dashboard: DashboardConfiguration | undefined): string | undefined {
  const label = t('documents.label.dashboard')
  return (
    badEnum(dashboard?.transition, SCREEN_TRANSITION_VALUES, label, 'transition') ??
    badEnum(dashboard?.smoothing, VALUE_SMOOTHING_VALUES, label, 'smoothing')
  )
}

function findScreenShapeError(screens: readonly ScreenConfiguration[]): string | undefined {
  for (const [index, screen] of screens.entries()) {
    if (typeof screen !== 'object' || screen === null || Array.isArray(screen)) {
      return t('validation.schemaKeys.hereMustBeAnObject', { here: `dashboard.screens[${index}]` })
    }
    const label = t('common.screenNumber', { number: index + 1 })
    const colorError = badColors(screen, label, ['widgets'])
    if (colorError) return colorError
    const loopError = badBoolean(screen.in_loop, label, 'in_loop')
    if (loopError) return loopError
    if (index === 0 && screen.in_loop === false) return t('validation.structure.theFirstScreenLeavesTheLoop')
  }
  return undefined
}

export function findScreenError(
  configuration: ApplicationConfiguration,
  unknownNames: UnknownNames = 'reject',
  site: ProblemSite = {}
): string | undefined {
  const dashboardError = findDashboardError(configuration.dashboard)
  if (dashboardError) return dashboardError
  const screens = configuration.dashboard?.screens
  if (screens === undefined) {
    return configuration.dashboard?.shared_layers === undefined
      ? undefined
      : t('validation.sharedLayers.noScreens', { id: '' })
  }
  if (!Array.isArray(screens)) return t('validation.structure.dashboardScreensMustBeAn')
  if (screens.length > MAXIMUM_SCREENS) {
    return t('validation.structure.aDashboardCarriesAtMost', { mAXIMUM_SCREENS: MAXIMUM_SCREENS, length: screens.length })
  }
  const shapeError = findScreenShapeError(screens)
  if (shapeError) return shapeError
  const board = configuration.board as PitrigBoardId | undefined
  if (screens.length > 0 && board && BOARD_PROFILES[board] && !BOARD_PROFILES[board].display) {
    return t('validation.structure.thisBoardHasNoDisplay')
  }
  const screenIds = screens.map((screen) => screen?.id)
  const duplicateScreen = firstDuplicate(screenIds)
  if (duplicateScreen !== undefined) {
    return t('validation.structure.twoScreensShareTheId', { id: JSON.stringify(duplicateScreen) })
  }
  const display = boardDisplay(configuration)
  const layerError = findSharedLayerError(configuration.dashboard?.shared_layers, screenIds, display)
  if (layerError) return layerError
  let actions = 0
  const pool = new Map<WidgetConfiguration['type'], number>()
  const widgetIds: (string | undefined)[] = []
  let lapTimers = 0

  const walk = (
    parent: WidgetParent,
    surface: { label: string; cap: number },
    originX: number,
    originY: number,
    depth: number
  ): string | undefined => {
    site.widgetId = undefined
    const widgets = widgetsOf(parent)
    const cap = depth === 0 ? surface.cap : MAXIMUM_WIDGETS_PER_CONTAINER
    if (widgets.length > cap) {
      const where = depth === 0 ? surface.label : t('validation.structure.aContainer')
      return t('validation.structure.whereHoldsLengthWidgetsThe', { where: where, length: widgets.length, cap: cap })
    }
    if (widgets.length > 0 && depth >= MAXIMUM_NESTING_DEPTH) {
      return t('validation.structure.containersAreNestedDepthDeep', { depth: depth + 1, maximum: MAXIMUM_NESTING_DEPTH })
    }
    for (const widget of widgets) {
      site.widgetId = widget.id
      const label = widgetLabel(widget)
      const modifierError = findModifierError(widget, label)
      if (modifierError) return modifierError
      const valueError = findWidgetValueError(widget, label, unknownNames)
      if (valueError) return valueError
      const geometryError = findWidgetGeometryError(widget, label, display)
      if (geometryError) return geometryError
      widgetIds.push(widget.id)
      lapTimers += countTextLapTimers(widget)
      const error = findActionError(widget.action, screenIds, label)
      if (error) return error
      if (widget.action && widget.action.type !== 'none') actions += 1
      pool.set(widget.type, (pool.get(widget.type) ?? 0) + 1)

      const box = widget.placement ?? {}
      if (display) {
        const left = originX + (box.x ?? 0)
        const top = originY + (box.y ?? 0)
        if (
          left + (box.width ?? 0) <= 0 ||
          top + (box.height ?? 0) <= 0 ||
          left >= display.width ||
          top >= display.height
        ) {
          return t('validation.structure.widgetIdSitsEntirelyOff', { id: widget.id ?? '' })
        }
      }

      if (widget.type === 'shape') {
        const nested = walk(
          widget,
          surface,
          originX + (box?.x ?? 0),
          originY + (box?.y ?? 0),
          depth + 1
        )
        if (nested) return nested
        continue
      }

      if (widget.type !== 'slot') continue
      if (depth > 0) {
        return t('validation.structure.labelIsASlotInside', { label: label })
      }
      const slotError = findSlotError(widget, label, unknownNames)
      if (slotError) return slotError
      for (const page of pagesOf(widget)) {
        const nested = walk(
          page,
          surface,
          originX + (box?.x ?? 0),
          originY + (box?.y ?? 0),
          depth + 1
        )
        if (nested) return nested
      }
    }
    return undefined
  }

  for (const [screenIndex, screen] of screens.entries()) {
    const label = t('common.screenNumber', { number: screenIndex + 1 })
    const error = walk(screen, { label, cap: MAXIMUM_WIDGETS_PER_SCREEN }, 0, 0, 0)
    if (error) return error
  }
  for (const [layerIndex, layer] of layersOf(configuration).entries()) {
    const label = t('common.sharedLayerNumber', { number: layerIndex + 1 })
    const error = walk(layer, { label, cap: MAXIMUM_WIDGETS_PER_LAYER }, 0, 0, 0)
    if (error) return error
  }

  site.widgetId = undefined
  const duplicateWidget = firstDuplicate(widgetIds)
  if (duplicateWidget !== undefined) {
    site.widgetId = duplicateWidget
    return t('validation.structure.twoWidgetsShareTheId', { id: JSON.stringify(duplicateWidget) })
  }

  for (const [type, count] of pool) {
    const cap = WIDGET_POOL_CAPACITIES[type]
    if (count > cap) {
      return t('validation.structure.thisDashboardUsesCountType', { count: count, type: type, cap: cap })
    }
  }
  if (actions > MAXIMUM_ACTIONS) {
    return t('validation.structure.thisDashboardHasActionsTap', { actions: actions, mAXIMUM_ACTIONS: MAXIMUM_ACTIONS })
  }
  if (lapTimers > 1) {
    return t('validation.structure.thisDashboardHasLaptimersSources', { lapTimers: lapTimers })
  }
  return undefined
}
