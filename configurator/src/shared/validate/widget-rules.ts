import {
  MAXIMUM_SLOT_PAGES,
  MAXIMUM_VALUE_MODIFIERS,
  MAXIMUM_WIDGET_CONDITIONS,
  SLOT_DISMISS_VALUES,
  SLOT_DURATION_FROM_VALUES,
  type SlotPageConfiguration,
  type SlotWidgetConfiguration,
  type ValueSourceConfiguration,
  type WidgetAction,
  type WidgetConfiguration
} from '../configuration-schema'
import { isSetColor } from '../color-alpha'
import { arrayOf, isTextWidget, pagesOf } from '../configuration-access'
import { widgetSources } from '../telemetry-bindings'
import { MAXIMUM_HOLD_MS } from '../widget-conditions'
import { badBinding, badEnum, badList, type UnknownNames } from './values'
import { t } from '../ui-text'

const LAP_TIMER_BINDING = 'session.lap.current_time'

function lapTimersOf(modifiers: unknown): number {
  return arrayOf(modifiers as { type?: string }[] | undefined).filter(
    (modifier) => modifier?.type === 'lap_timer'
  ).length
}

function textSourcesOf(widget: WidgetConfiguration): ReadonlySet<unknown> {
  return new Set<unknown>(isTextWidget(widget) ? arrayOf(widget.sources) : [])
}

export function countLapTimers(widget: WidgetConfiguration): number {
  return widgetSources(widget).filter((source) => lapTimersOf(source?.modifiers) > 0).length
}

export function countTextLapTimers(widget: WidgetConfiguration): number {
  const text = textSourcesOf(widget)
  return widgetSources(widget).filter(
    (source) => text.has(source) && lapTimersOf(source?.modifiers) > 0
  ).length
}

function findLapTimerError(
  source: ValueSourceConfiguration | undefined,
  index: number,
  label: string
): string | undefined {
  const lapTimers = lapTimersOf(source?.modifiers)
  if (lapTimers > 1) {
    return t('validation.widgetRules.sourceOfLabelUsesTheLap', { number: index + 1, label, lapTimers })
  }
  if (lapTimers === 1 && source?.binding !== LAP_TIMER_BINDING) {
    return t('validation.widgetRules.sourceOfLabelUsesTheLap2', { number: index + 1, label, binding: source?.binding ?? '', lapTimer: LAP_TIMER_BINDING })
  }
  return undefined
}

export function findModifierError(
  widget: WidgetConfiguration,
  label: string
): string | undefined {
  const text = textSourcesOf(widget)
  for (const [index, source] of widgetSources(widget).entries()) {
    const modifiers = source?.modifiers
    if (modifiers === undefined) continue
    if (!Array.isArray(modifiers)) {
      return t('validation.widgetRules.sourceOfLabelHasAModifiers', { number: index + 1, label })
    }
    if (modifiers.length > MAXIMUM_VALUE_MODIFIERS) {
      return t('validation.widgetRules.sourceOfLabelHasLengthModifiers', { number: index + 1, label, length: modifiers.length, maximum: MAXIMUM_VALUE_MODIFIERS })
    }
    if (!text.has(source)) continue
    const lapTimerError = findLapTimerError(source, index, label)
    if (lapTimerError) return lapTimerError
  }
  return undefined
}

export function findLapTimerSourceError(
  widget: WidgetConfiguration,
  label: string
): string | undefined {
  for (const [index, source] of widgetSources(widget).entries()) {
    const error = findLapTimerError(source, index, label)
    if (error) return error
  }
  return undefined
}

export function findSlotError(
  widget: SlotWidgetConfiguration,
  label: string,
  unknownNames: UnknownNames = 'reject'
): string | undefined {
  const painted =
    isSetColor(widget.background_color) ||
    isSetColor(widget.background_grad_color) ||
    (widget.border?.width_px ?? 0) > 0 ||
    (widget.border?.radius_px ?? 0) > 0 ||
    Boolean(widget.title?.text) ||
    Boolean(widget.title?.source?.binding) ||
    (widget.conditions?.length ?? 0) > 0 ||
    Boolean(widget.condition_source?.binding)
  if (painted) {
    return t('validation.widgetRules.labelIsASlotWith', { label: label })
  }
  if (widget.action && (widget.action.type ?? 'none') !== 'none') {
    return t('validation.widgetRules.labelIsASlotAnd', { label: label })
  }
  const pages = pagesOf(widget)
  if (pages.length === 0) {
    return t('validation.widgetRules.labelIsASlotWith2', { label: label })
  }
  if (pages.length > MAXIMUM_SLOT_PAGES) {
    return t('validation.widgetRules.labelHasLengthPagesThe', { label: label, length: pages.length, mAXIMUM_SLOT_PAGES: MAXIMUM_SLOT_PAGES })
  }
  if (!pages.some((page) => page.in_loop !== false && page.loop_while !== true)) {
    return t('validation.widgetRules.labelHasNoPageIn', { label: label })
  }
  for (const [index, page] of pages.entries()) {
    const error = findSlotPageError(page, t('validation.ranges.pageOfLabel', { number: index + 1, label }), unknownNames)
    if (error) return error
  }
  return undefined
}

function findSlotPageError(
  page: SlotPageConfiguration,
  where: string,
  unknownNames: UnknownNames
): string | undefined {
  const listError = badList(page.conditions, MAXIMUM_WIDGET_CONDITIONS, where, 'rules')
  if (listError) return listError
  const duration = page.duration_ms ?? 0
  const rules = arrayOf(page.conditions).length
  if (duration > MAXIMUM_HOLD_MS) {
    return t('validation.widgetRules.whereStaysUpForDuration', { where: where, duration: duration, maximum: MAXIMUM_HOLD_MS })
  }
  const dismissError = badEnum(page.dismiss, SLOT_DISMISS_VALUES, where, 'dismiss')
  if (dismissError) return dismissError
  if (((page.dismiss ?? 'next_event') === 'timed') !== ((page.dismiss_ms ?? 0) !== 0)) {
    return t('validation.widgetRules.whereDismissesForATime', { where })
  }
  const trigger = page.trigger ?? 'none'
  const step = page.change_step ?? 0
  if (!Number.isFinite(step) || step < 0) {
    return t('validation.widgetRules.whereCountsANegativeStep', { where })
  }
  const fromError = badEnum(page.duration_from, SLOT_DURATION_FROM_VALUES, where, 'duration_from')
  if (fromError) return fromError
  if (page.duration_from === 'rule_start' && (trigger !== 'conditions' || duration === 0)) {
    return t('validation.widgetRules.whereCountsFromARuleStart', { where })
  }
  if (page.loop_while === true && (trigger !== 'none' || page.in_loop === false)) {
    return t('validation.widgetRules.whereLoopsWhileOutOfLoop', { where })
  }
  if (trigger === 'none' && page.loop_while === true) {
    if (!page.source?.binding || rules === 0 || duration > 0 || step > 0) {
      return t('validation.widgetRules.whereLoopsWhileNeedsRules', { where })
    }
    return badBinding(page.source.binding, '', where, t('validation.widgetValues.theSource'), unknownNames)
  }
  if (trigger === 'none') {
    return rules > 0 || duration > 0 || step > 0
      ? t('validation.widgetRules.whereHasNoTriggerSo', { where: where })
      : undefined
  }
  if (step > 0 && trigger !== 'value_changed') {
    return t('validation.widgetRules.whereStepsWithoutAChange', { where })
  }
  if (!page.source?.binding) {
    return t('validation.widgetRules.whereHasATriggerBut', { where: where })
  }
  const unknown = badBinding(page.source.binding, '', where, t('validation.widgetValues.theSource'), unknownNames)
  if (unknown) return unknown
  if (trigger === 'value_changed' && duration === 0) {
    return t('validation.widgetRules.whereAppearsOnAChange', { where: where })
  }
  if (trigger === 'value_changed' && rules > 0) {
    return t('validation.widgetRules.whereAppearsOnAChange2', { where: where })
  }
  if (trigger === 'conditions' && rules === 0) {
    return t('validation.widgetRules.whereAppearsOnAComparison', { where: where })
  }
  return undefined
}

export function findActionError(
  action: WidgetAction | undefined,
  screenIds: readonly (string | undefined)[],
  owner: string
): string | undefined {
  if (!action) return undefined
  const type = action.type ?? 'none'
  if (type === 'goto_screen') {
    if (!action.screen) return t('validation.widgetRules.ownerNavigatesToAScreen', { owner: owner })
    if (!screenIds.includes(action.screen)) {
      return t('validation.widgetRules.ownerNavigatesToScreenScreen', { owner: owner, screen: action.screen })
    }
    return undefined
  }
  if (action.screen) {
    return t('validation.widgetRules.ownerNamesAScreenFor', { owner: owner, type: type })
  }
  return undefined
}
