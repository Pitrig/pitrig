import {
  MAXIMUM_CONTROL_BINDINGS,
  MAXIMUM_INPUT_SOURCES,
  type ControlBinding,
  type InputButton
} from '@shared/configuration-schema'
import { arrayOf } from '@shared/configuration-access'
import { PAGE_ACTIONS, SCREEN_ACTIONS, SLOT_ACTIONS } from '@shared/control-actions'
import type { DeviceConfiguration } from '@shared/device'
import { ensureControls } from '@/features/configuration/dashboard-editor'
import { holdsOnly } from './action-rows'
import { HELD_BY, isHeldAction, keyOfBinding, targetOf, type ActionTarget } from './action-targets'
import {
  buttonAt,
  buttonNumbers,
  buttonOfInput,
  isAutomaticName,
  sameInput,
  sourcesOf,
  type Chip
} from './assign-model'
import { blocksOf } from './blocks'
import { watchedButtons } from './watched-buttons'

export type Problem = 'buttons' | 'actions'

function bindingList(configuration: DeviceConfiguration): ControlBinding[] {
  const controls = ensureControls(configuration)
  controls.bindings ??= []
  return controls.bindings
}

function rowBindings(configuration: DeviceConfiguration, key: string): ControlBinding[] {
  return bindingList(configuration).filter((binding) => keyOfBinding(binding) === key)
}

function bindingsOfButton(configuration: DeviceConfiguration, number: number): ControlBinding[] {
  return bindingList(configuration).filter((binding) => (binding.button ?? 1) === number)
}

function hasName(configuration: DeviceConfiguration, number: number): boolean {
  return !isAutomaticName(buttonAt(configuration, number)?.name, number)
}

function freeNumber(configuration: DeviceConfiguration): number | undefined {
  const watched = watchedButtons(configuration)
  return buttonNumbers().find(
    (number) =>
      !hasName(configuration, number) &&
      sourcesOf(configuration, number).length === 0 &&
      bindingsOfButton(configuration, number).length === 0 &&
      !watched.has(number)
  )
}

function ensureButton(configuration: DeviceConfiguration, number: number): InputButton {
  const inputs = configuration.inputs ?? {}
  const buttons = inputs.buttons ?? []
  while (buttons.length < number) buttons.push({})
  inputs.buttons = buttons
  configuration.inputs = inputs
  return buttons[number - 1] ?? {}
}

function wire(configuration: DeviceConfiguration, number: number, id: string): void {
  const button = ensureButton(configuration, number)
  button.sources = [...arrayOf(button.sources), { id }]
}

function unwire(configuration: DeviceConfiguration, number: number, id: string): void {
  const button = buttonAt(configuration, number)
  if (button) button.sources = arrayOf(button.sources).filter((source) => !sameInput(source.id, id))
}

function leaveRotary(configuration: DeviceConfiguration, id: string): void {
  for (const position of configuration.inputs?.switch?.positions ?? []) {
    if (sameInput(position.id, id)) delete position.id
  }
}

function releaseIfIdle(configuration: DeviceConfiguration, number: number): void {
  const idle =
    bindingsOfButton(configuration, number).length === 0 &&
    !hasName(configuration, number) &&
    !watchedButtons(configuration).has(number)
  const buttons = configuration.inputs?.buttons
  if (idle && buttons && number <= buttons.length) buttons[number - 1] = {}
}

function heldOnlyIn(configuration: DeviceConfiguration, target: ActionTarget): boolean {
  if (target.action !== 'show_page') return false
  return holdsOnly(target, blocksOf(configuration).find((block) => block.id === target.slot))
}

function newBinding(
  target: ActionTarget,
  number: number,
  template: ControlBinding | undefined,
  heldOnly: boolean
): ControlBinding {
  const held = template?.action !== undefined ? isHeldAction(template.action) : heldOnly
  const binding: ControlBinding = {
    button: number,
    action: held ? (HELD_BY[target.action] ?? target.action) : target.action
  }
  if (target.screen !== undefined && SCREEN_ACTIONS.has(target.action)) binding.screen = target.screen
  if (target.slot !== undefined && SLOT_ACTIONS.has(target.action)) binding.slot = target.slot
  if (target.page !== undefined && PAGE_ACTIONS.has(target.action)) binding.page = target.page
  if (template?.wrap === false) binding.wrap = false
  if (template?.repeat) binding.repeat = true
  return binding
}

function copyBindings(configuration: DeviceConfiguration, from: ControlBinding[], number: number): boolean {
  const list = bindingList(configuration)
  if (list.length + from.length > MAXIMUM_CONTROL_BINDINGS) return false
  for (const binding of from) list.push({ ...binding, button: number })
  return true
}

function waitingIn(configuration: DeviceConfiguration, key: string): ControlBinding | undefined {
  return rowBindings(configuration, key).find(
    (binding) => sourcesOf(configuration, binding.button ?? 1).length === 0
  )
}

function addBinding(
  configuration: DeviceConfiguration,
  target: ActionTarget,
  key: string,
  number: number
): Problem | undefined {
  const waiting = waitingIn(configuration, key)
  if (waiting) {
    const left = waiting.button ?? 1
    waiting.button = number
    releaseIfIdle(configuration, left)
    return undefined
  }
  const list = bindingList(configuration)
  if (list.length >= MAXIMUM_CONTROL_BINDINGS) return 'actions'
  list.push(newBinding(target, number, rowBindings(configuration, key)[0], heldOnlyIn(configuration, target)))
  return undefined
}

function attachWired(
  configuration: DeviceConfiguration,
  target: ActionTarget,
  key: string,
  id: string,
  button: number
): Problem | undefined {
  const own = bindingsOfButton(configuration, button)
  if (own.some((binding) => keyOfBinding(binding) === key)) return undefined
  if (sourcesOf(configuration, button).length <= 1) {
    return addBinding(configuration, target, key, button)
  }
  const free = freeNumber(configuration)
  if (free === undefined) return 'buttons'
  unwire(configuration, button, id)
  wire(configuration, free, id)
  if (!copyBindings(configuration, own, free)) return 'actions'
  return addBinding(configuration, target, key, free)
}

function onlyDoes(configuration: DeviceConfiguration, key: string, number: number): boolean {
  const own = bindingsOfButton(configuration, number)
  return own.length > 0 && own.every((binding) => keyOfBinding(binding) === key)
}

function attachFree(
  configuration: DeviceConfiguration,
  target: ActionTarget,
  key: string,
  id: string
): Problem | undefined {
  const waiting = waitingIn(configuration, key)
  if (waiting) {
    wire(configuration, waiting.button ?? 1, id)
    return undefined
  }
  const free = freeNumber(configuration)
  if (free !== undefined && bindingList(configuration).length < MAXIMUM_CONTROL_BINDINGS) {
    wire(configuration, free, id)
    return addBinding(configuration, target, key, free)
  }
  const shared = buttonNumbers().find(
    (number) =>
      onlyDoes(configuration, key, number) &&
      sourcesOf(configuration, number).length < MAXIMUM_INPUT_SOURCES
  )
  if (shared !== undefined) {
    wire(configuration, shared, id)
    return undefined
  }
  return free === undefined ? 'buttons' : 'actions'
}

export function attachIn(
  configuration: DeviceConfiguration,
  target: ActionTarget,
  key: string,
  id: string
): Problem | undefined {
  leaveRotary(configuration, id)
  const button = buttonOfInput(configuration, id)
  return button === undefined
    ? attachFree(configuration, target, key, id)
    : attachWired(configuration, target, key, id, button)
}

function removeRowBindings(configuration: DeviceConfiguration, key: string, number: number): void {
  const controls = ensureControls(configuration)
  controls.bindings = arrayOf(controls.bindings).filter(
    (binding) => !((binding.button ?? 1) === number && keyOfBinding(binding) === key)
  )
}

export function detachIn(configuration: DeviceConfiguration, key: string, chip: Chip): void {
  const number = chip.button
  const id = chip.input
  if (id === undefined) {
    removeRowBindings(configuration, key, number)
    releaseIfIdle(configuration, number)
    return
  }
  if (sourcesOf(configuration, number).length > 1) {
    const others = bindingsOfButton(configuration, number).filter(
      (binding) => keyOfBinding(binding) !== key
    )
    unwire(configuration, number, id)
    const free = others.length > 0 ? freeNumber(configuration) : undefined
    if (free !== undefined && copyBindings(configuration, others, free)) wire(configuration, free, id)
    return
  }
  removeRowBindings(configuration, key, number)
  releaseIfIdle(configuration, number)
}

export function takeOverIn(
  configuration: DeviceConfiguration,
  target: ActionTarget,
  key: string,
  id: string
): Problem | undefined {
  const button = buttonOfInput(configuration, id)
  if (button !== undefined && sourcesOf(configuration, button).length > 1) {
    unwire(configuration, button, id)
  } else if (button !== undefined) {
    const controls = ensureControls(configuration)
    controls.bindings = arrayOf(controls.bindings).filter(
      (binding) => (binding.button ?? 1) !== button || keyOfBinding(binding) === key
    )
  }
  return attachIn(configuration, target, key, id)
}

export function applyOption(
  configuration: DeviceConfiguration,
  key: string,
  change: { wrap?: boolean; repeat?: boolean; held?: boolean }
): void {
  for (const binding of rowBindings(configuration, key)) {
    if (change.wrap !== undefined) {
      if (change.wrap) delete binding.wrap
      else binding.wrap = false
    }
    if (change.repeat !== undefined) {
      if (change.repeat) binding.repeat = true
      else delete binding.repeat
    }
    if (change.held !== undefined) {
      const base = targetOf(binding).action
      binding.action = change.held ? (HELD_BY[base] ?? base) : base
    }
  }
}
