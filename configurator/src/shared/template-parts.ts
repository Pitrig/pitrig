import { allWidgetsOf } from './configuration-access'
import {
  MAXIMUM_SLOT_PAGES,
  type ApplicationConfiguration,
  type SlotPageConfiguration
} from './configuration-schema'
import { applyOptions } from './template-options'
import { t } from './ui-text'

export const PART_SIDES = ['left', 'right'] as const
export type PartSide = (typeof PART_SIDES)[number]
export type PagePlace = PartSide | 'off'

interface TemplatePagePart {
  id: string
  name: string
  page: SlotPageConfiguration
}

interface TemplateAlertPart {
  id: string
  name: string
  pages: SlotPageConfiguration[]
}

export interface TemplatePatch {
  widget: string
  path?: string
  value?: unknown
  first_loop_page?: number
}

export interface TemplateOptionChoice {
  id: string
  name: string
  patches: TemplatePatch[]
}

export interface TemplateOption {
  id: string
  name: string
  choices: TemplateOptionChoice[]
}

export interface PartChoice {
  pages: Record<string, PagePlace>
  alerts: Record<string, PartSide>
  options?: Record<string, string>
}

export interface TemplateParts {
  slots: Record<PartSide, string>
  per_side: number
  pages: TemplatePagePart[]
  alerts: TemplateAlertPart[]
  options?: TemplateOption[]
  defaults: PartChoice
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function named(value: unknown): value is Record<string, unknown> & { id: string; name: string } {
  return isRecord(value) && typeof value.id === 'string' && typeof value.name === 'string'
}

export const MAXIMUM_SETTINGS = 32
export const MAXIMUM_CHOICES = 16

const FORBIDDEN_STEPS: readonly string[] = ['__proto__', 'prototype', 'constructor', 'length']
const MAXIMUM_PATH_STEPS = 16
const OVERSIZED_INDEX = /^\d{4,}$/

function validPath(path: unknown): boolean {
  if (typeof path !== 'string') return false
  const steps = path.split('.')
  return (
    steps.length <= MAXIMUM_PATH_STEPS &&
    !steps.some((step) => FORBIDDEN_STEPS.includes(step) || OVERSIZED_INDEX.test(step))
  )
}

function validPatch(patch: unknown): boolean {
  return (
    isRecord(patch) &&
    typeof patch.widget === 'string' &&
    (patch.path === undefined || validPath(patch.path)) &&
    (patch.first_loop_page === undefined || Number.isInteger(patch.first_loop_page))
  )
}

function validOption(option: unknown): boolean {
  return (
    named(option) &&
    Array.isArray(option.choices) &&
    option.choices.length > 0 &&
    option.choices.length <= MAXIMUM_CHOICES &&
    option.choices.every((choice) => named(choice) && Array.isArray(choice.patches) && choice.patches.every(validPatch))
  )
}

export function hasSlotParts(parts: TemplateParts): boolean {
  return parts.pages.length > 0
}

function optionsOnly(value: Record<string, unknown>): TemplateParts | undefined {
  const options = value.options
  if (!Array.isArray(options) || options.length === 0 || options.length > MAXIMUM_SETTINGS) return undefined
  if (!options.every(validOption)) return undefined
  return {
    slots: { left: '', right: '' },
    per_side: 0,
    pages: [],
    alerts: [],
    options: options as TemplateOption[],
    defaults: { pages: {}, alerts: {} }
  }
}

export function templatePartsOf(value: unknown): TemplateParts | undefined {
  if (!isRecord(value)) return undefined
  if (value.slots === undefined && value.pages === undefined && value.defaults === undefined) {
    return optionsOnly(value)
  }
  if (!isRecord(value.slots) || !isRecord(value.defaults)) return undefined
  const { slots, defaults } = value
  if (typeof slots.left !== 'string' || typeof slots.right !== 'string') return undefined
  if (typeof value.per_side !== 'number' || !Array.isArray(value.pages) || !Array.isArray(value.alerts)) {
    return undefined
  }
  if (!value.pages.every((part) => named(part) && isRecord(part.page))) return undefined
  if (!value.alerts.every((part) => named(part) && Array.isArray(part.pages))) return undefined
  if (!isRecord(defaults.pages) || !isRecord(defaults.alerts)) return undefined
  if (value.options !== undefined && !(Array.isArray(value.options) && value.options.every(validOption))) {
    return undefined
  }
  return value as unknown as TemplateParts
}

function pagesOnSide(parts: TemplateParts, choice: PartChoice, side: PartSide): number {
  return parts.pages.filter((part) => choice.pages[part.id] === side).length
}

function alertPagesOnSide(parts: TemplateParts, choice: PartChoice, side: PartSide): number {
  return parts.alerts
    .filter((part) => choice.alerts[part.id] === side)
    .reduce((total, part) => total + part.pages.length, 0)
}

export function partChoiceProblem(parts: TemplateParts, choice: PartChoice): string | undefined {
  if (!hasSlotParts(parts)) return undefined
  for (const side of PART_SIDES) {
    const pages = pagesOnSide(parts, choice, side)
    const label = t(side === 'left' ? 'templates.partsDialog.left' : 'templates.partsDialog.right')
    if (pages === 0) return t('templates.partsDialog.sideNeedsAPage', { side: label })
    if (pages > parts.per_side) {
      return t('templates.partsDialog.sideHoldsTooManyPages', { side: label, maximum: parts.per_side })
    }
    const total = pages + alertPagesOnSide(parts, choice, side)
    if (total > MAXIMUM_SLOT_PAGES) {
      return t('templates.partsDialog.sideHoldsTooManyInAll', { side: label, count: total, maximum: MAXIMUM_SLOT_PAGES })
    }
  }
  return undefined
}

function pagesFor(parts: TemplateParts, choice: PartChoice, side: PartSide): SlotPageConfiguration[] {
  const loop = parts.pages.filter((part) => choice.pages[part.id] === side).map((part) => part.page)
  const alerts = parts.alerts.filter((part) => choice.alerts[part.id] === side).flatMap((part) => part.pages)
  return structuredClone([...loop, ...alerts])
}

export function assembleParts(
  configuration: ApplicationConfiguration,
  parts: TemplateParts,
  choice: PartChoice
): ApplicationConfiguration {
  const assembled = structuredClone(configuration)
  for (const widget of hasSlotParts(parts) ? allWidgetsOf(assembled) : []) {
    if (widget.type !== 'slot') continue
    for (const side of PART_SIDES) {
      if (widget.id === parts.slots[side]) widget.pages = pagesFor(parts, choice, side)
    }
  }
  applyOptions(assembled, parts.options ?? [], { ...parts.defaults.options, ...choice.options })
  return assembled
}
