import type { ControlAction, ControlBinding } from '@shared/configuration-schema'
import { PAGE_ACTIONS, SCREEN_ACTIONS, SLOT_ACTIONS } from '@shared/control-actions'

export interface ActionTarget {
  action: ControlAction
  screen?: string
  slot?: string
  page?: number
}

export const HELD_BY: Readonly<Partial<Record<ControlAction, ControlAction>>> = {
  show_screen: 'hold_screen',
  show_page: 'hold_page'
}

const SHOWN_BY: Readonly<Partial<Record<ControlAction, ControlAction>>> = {
  hold_screen: 'show_screen',
  hold_page: 'show_page'
}

export function rowActionOf(action: ControlAction): ControlAction {
  return SHOWN_BY[action] ?? action
}

export function isHeldAction(action: ControlAction): boolean {
  return SHOWN_BY[action] !== undefined
}

export function targetOf(binding: ControlBinding): ActionTarget {
  const action = binding.action ?? 'next_screen'
  const target: ActionTarget = { action: rowActionOf(action) }
  if (SCREEN_ACTIONS.has(action)) target.screen = binding.screen ?? ''
  if (SLOT_ACTIONS.has(action)) target.slot = binding.slot ?? ''
  if (PAGE_ACTIONS.has(action)) target.page = binding.page ?? 1
  return target
}

export function keyOf(target: ActionTarget): string {
  return [target.action, target.screen ?? '', target.slot ?? '', target.page ?? ''].join('|')
}

export function keyOfBinding(binding: ControlBinding): string {
  return keyOf(targetOf(binding))
}
