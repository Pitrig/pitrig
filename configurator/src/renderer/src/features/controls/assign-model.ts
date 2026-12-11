import {
  MAXIMUM_INPUT_BUTTONS,
  type ControlBinding,
  type InputButton
} from '@shared/configuration-schema'
import { arrayOf } from '@shared/configuration-access'
import type { DeviceConfiguration } from '@shared/device'
import { t } from '@shared/ui-text'
import { keyOfBinding } from './action-targets'
import { boardKeyOf } from '@shared/board-keys'
import { inputLabel } from './inputs-document'

export interface Chip {
  button: number
  input?: string
  label: string
  title: string
}

const SHORT_TAIL = /\s(B\d+|POV.*)$/

export function sameInput(left: string | undefined, right: string | undefined): boolean {
  return left !== undefined && right !== undefined && left.toLowerCase() === right.toLowerCase()
}

export function shortLabel(id: string): string {
  const key = boardKeyOf(id)
  if (key !== undefined) return t('controls.boardKeys.key', { number: key })
  const label = inputLabel(id)
  return SHORT_TAIL.exec(label)?.[1] ?? label
}

export function bindingsIn(configuration: DeviceConfiguration | undefined): ControlBinding[] {
  return [...arrayOf(configuration?.dashboard?.controls?.bindings)]
}

export function buttonAt(
  configuration: DeviceConfiguration | undefined,
  number: number
): InputButton | undefined {
  return configuration?.inputs?.buttons?.[number - 1]
}

export function sourcesOf(configuration: DeviceConfiguration | undefined, number: number): string[] {
  return arrayOf(buttonAt(configuration, number)?.sources).flatMap((source) =>
    source.id ? [source.id] : []
  )
}

export function buttonOfInput(configuration: DeviceConfiguration | undefined, id: string): number | undefined {
  const buttons = arrayOf(configuration?.inputs?.buttons)
  const index = buttons.findIndex((button) =>
    arrayOf(button.sources).some((source) => sameInput(source.id, id))
  )
  return index >= 0 ? index + 1 : undefined
}

export function positionOfInput(draft: DeviceConfiguration | undefined, id: string): number | undefined {
  const index = arrayOf(draft?.inputs?.switch?.positions).findIndex((position) =>
    sameInput(position.id, id)
  )
  return index >= 0 ? index + 1 : undefined
}

export function keysOfInput(draft: DeviceConfiguration | undefined, id: string): string[] {
  const button = buttonOfInput(draft, id)
  if (button === undefined) return []
  const keys = bindingsIn(draft)
    .filter((binding) => (binding.button ?? 1) === button)
    .map(keyOfBinding)
  return [...new Set(keys)]
}

export function isAutomaticName(name: string | undefined, number: number): boolean {
  return !name || name === t('controls.document.buttonNumber', { number })
}

export function buttonNumbers(): number[] {
  return Array.from({ length: MAXIMUM_INPUT_BUTTONS }, (_, index) => index + 1)
}

function wiredInputs(draft: DeviceConfiguration | undefined): string[] {
  const buttons = arrayOf(draft?.inputs?.buttons).flatMap((button) => arrayOf(button.sources))
  const positions = arrayOf(draft?.inputs?.switch?.positions)
  return [...buttons, ...positions].flatMap((source) => (source.id ? [source.id] : []))
}

function chipLabel(draft: DeviceConfiguration | undefined, id: string): string {
  const short = shortLabel(id)
  const twin = wiredInputs(draft).some((other) => !sameInput(other, id) && shortLabel(other) === short)
  return twin ? inputLabel(id) : short
}

export function chipsOf(draft: DeviceConfiguration | undefined, key: string): Chip[] {
  const numbers = [
    ...new Set(
      bindingsIn(draft)
        .filter((binding) => keyOfBinding(binding) === key)
        .map((binding) => binding.button ?? 1)
    )
  ]
  return numbers.flatMap((number): Chip[] => {
    const sources = sourcesOf(draft, number)
    if (sources.length === 0) {
      return [
        {
          button: number,
          label: t('controls.assign.number', { number }),
          title: t('controls.assign.waiting', { number })
        }
      ]
    }
    const name = buttonAt(draft, number)?.name
    const own = isAutomaticName(name, number) ? undefined : name
    return sources.map((input) => {
      const short = chipLabel(draft, input)
      const label = own ? (sources.length > 1 ? `${own} · ${short}` : own) : short
      return { button: number, input, label, title: inputLabel(input) }
    })
  })
}

export function hasInput(draft: DeviceConfiguration | undefined, key: string): boolean {
  return chipsOf(draft, key).some((chip) => chip.input !== undefined)
}
