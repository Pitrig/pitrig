import type { SlotPageConfiguration, SlotTrigger } from '@shared/configuration-schema'
import { defaultRule } from '@shared/widget-conditions'

const DEFAULT_CHANGE_DURATION_MS = 2000

export function startRules(page: SlotPageConfiguration): void {
  if (!page.conditions?.length) page.conditions = [defaultRule(page.source?.binding, 1)]
}

export function clearTrigger(page: SlotPageConfiguration): void {
  delete page.trigger
  delete page.source
  delete page.conditions
  delete page.duration_ms
  delete page.duration_from
  delete page.change_step
}

export function chooseTrigger(page: SlotPageConfiguration, trigger: SlotTrigger): void {
  if (trigger === 'none') {
    clearTrigger(page)
    return
  }
  page.trigger = trigger
  delete page.loop_while
  if (trigger === 'value_changed') {
    delete page.conditions
    delete page.duration_from
    if (!page.duration_ms) page.duration_ms = DEFAULT_CHANGE_DURATION_MS
    return
  }
  delete page.change_step
  startRules(page)
}
