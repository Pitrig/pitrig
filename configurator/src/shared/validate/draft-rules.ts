import {
  MAXIMUM_SPRITE_FRAMES,
  type ApplicationConfiguration,
  type GraphWidgetConfiguration,
  type LedEffect,
  type WidgetConfiguration
} from '../configuration-schema'
import { allWidgetsOf, pagesOf } from '../configuration-access'
import { documentFonts } from '../document-fonts'
import { t } from '../ui-text'
import { MINIMUM_GRAPH_PLOT_WIDTH_PX, graphPlotReserve } from '../widget-box'
import { findBoardKeyDraftError } from './controls'
import { findFontBudgetError } from './fonts'
import { labelOfDevice, labelOfEffect } from './hardware'
import { findTransportDraftError } from './transport'
import { findRealError, widgetLabel } from './values'
import type { ProblemSite } from './structure'
import { countLapTimers, findLapTimerSourceError } from './widget-rules'

function findPlotError(widget: GraphWidgetConfiguration, label: string): string | undefined {
  const width = widget.placement?.width ?? 0
  const used =
    2 * (widget.border?.width_px ?? 0) +
    (widget.padding?.left ?? 0) +
    (widget.padding?.right ?? 0) +
    2 * graphPlotReserve(widget)
  return width - used < MINIMUM_GRAPH_PLOT_WIDTH_PX
    ? t('validation.draftRules.labelLeavesNoRoomFor', { label, used, width, minimum: MINIMUM_GRAPH_PLOT_WIDTH_PX })
    : undefined
}

function findWidgetDraftError(widget: WidgetConfiguration): string | undefined {
  const label = widgetLabel(widget)
  const lapTimerError = findLapTimerSourceError(widget, label)
  if (lapTimerError) return lapTimerError
  switch (widget.type) {
    case 'graph':
      return findPlotError(widget, label)
    case 'image':
      return (widget.sprite_frame ?? 0) < MAXIMUM_SPRITE_FRAMES
        ? undefined
        : t('validation.draftRules.labelNamesFrameFrame', { label, frame: widget.sprite_frame ?? 0, last: MAXIMUM_SPRITE_FRAMES - 1 })
    case 'slot':
      for (const [index, page] of pagesOf(widget).entries()) {
        if ((page.trigger ?? 'none') === 'none' && page.loop_while !== true && page.source?.binding) {
          const where = t('validation.ranges.pageOfLabel', { number: index + 1, label })
          return t('validation.widgetRules.whereHasNoTriggerSo', { where })
        }
      }
      return undefined
    default:
      return undefined
  }
}

function findDashboardDraftError(
  configuration: ApplicationConfiguration,
  site: ProblemSite
): string | undefined {
  const widgets = allWidgetsOf(configuration)
  for (const widget of widgets) {
    const error = findWidgetDraftError(widget)
    if (error) {
      site.widgetId = widget.id
      return error
    }
  }
  const lapTimers = widgets.reduce((total, widget) => total + countLapTimers(widget), 0)
  return lapTimers > 1
    ? t('validation.structure.thisDashboardHasLaptimersSources', { lapTimers })
    : undefined
}

function findRampOrderError(effect: LedEffect, label: string): string | undefined {
  let climbed = Number.NEGATIVE_INFINITY
  for (const [index, stop] of (effect.stops ?? []).entries()) {
    const at = stop?.at ?? 0
    if (at <= climbed) {
      return t('validation.widgetValues.labelHasAColourRampWhose', { label, number: index + 1 })
    }
    climbed = at
  }
  let reached = Number.NEGATIVE_INFINITY
  for (const [index, step] of (effect.steps ?? []).entries()) {
    const threshold = step?.threshold ?? 0
    if (threshold < reached) {
      return t('validation.ledValues.labelHasStepNumberBelow', { label, number: index + 1 })
    }
    reached = threshold
  }
  return undefined
}

function findHardwareDraftError(configuration: ApplicationConfiguration): string | undefined {
  const ids = new Set<string>()
  for (const [index, device] of (configuration.hardware ?? []).entries()) {
    if (device.id) {
      if (ids.has(device.id)) {
        return t('validation.hardware.twoDevicesShareTheId', { id: JSON.stringify(device.id) })
      }
      ids.add(device.id)
    }
    const label = labelOfDevice(device, index)
    for (const [order, effect] of (device.effects ?? []).entries()) {
      const error = findRampOrderError(effect, labelOfEffect(effect, order, label))
      if (error) return error
    }
  }
  return undefined
}

export function findDraftError(
  configuration: ApplicationConfiguration,
  site: ProblemSite = {}
): string | undefined {
  return (
    findDashboardDraftError(configuration, site) ??
    findHardwareDraftError(configuration) ??
    findTransportDraftError(configuration) ??
    findBoardKeyDraftError(configuration) ??
    findFontBudgetError(documentFonts(configuration)) ??
    findRealError(configuration)
  )
}
