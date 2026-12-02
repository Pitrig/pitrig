import { allWidgetsOf } from './configuration-access'
import type { WidgetConfiguration } from './configuration-schema'
import { PITRIG_BOARD_IDS, type DeviceConfiguration } from './device'
import { applyOptions } from './template-options'
import type { TemplateOption, TemplateOptionChoice, TemplatePatch } from './template-parts'
import { validateDraft } from './configuration-validate'

type Record_ = Record<string, unknown>

export interface StructuralChange {
  added: string[]
  removed: string[]
  other: boolean
}

export interface SettingsDiff {
  patches: TemplatePatch[]
  structural: StructuralChange
}

export interface SettingsProblem {
  option: string
  choice: string
  widgets?: string[]
  error?: string
}

export const NO_STRUCTURAL_CHANGE: StructuralChange = { added: [], removed: [], other: false }

function isRecord(value: unknown): value is Record_ {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function sameValue(left: unknown, right: unknown): boolean {
  if (left === right) return true
  if (typeof left !== 'object' || typeof right !== 'object' || left === null || right === null) {
    return false
  }
  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((entry, index) => sameValue(entry, right[index]))
    )
  }
  const keys = Object.keys(left)
  return (
    keys.length === Object.keys(right).length &&
    keys.every((key) => key in right && sameValue((left as Record_)[key], (right as Record_)[key]))
  )
}

function widgetSkeleton(widget: unknown): unknown {
  if (!isRecord(widget)) return widget
  return {
    id: widget.id,
    type: widget.type,
    ...(Array.isArray(widget.widgets) ? { widgets: widget.widgets.map(widgetSkeleton) } : {}),
    ...(Array.isArray(widget.pages) ? { pages: widget.pages.map(skeleton) } : {})
  }
}

function skeleton(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(skeleton)
  if (!isRecord(value)) return value
  const result: Record_ = {}
  for (const [key, entry] of Object.entries(value)) {
    result[key] = key === 'widgets' && Array.isArray(entry) ? entry.map(widgetSkeleton) : skeleton(entry)
  }
  return result
}

function widgetsById(configuration: DeviceConfiguration): Map<string, WidgetConfiguration> {
  const found = new Map<string, WidgetConfiguration>()
  for (const widget of allWidgetsOf(configuration)) {
    if (widget.id !== undefined && !found.has(widget.id)) found.set(widget.id, widget)
  }
  return found
}

export function widgetIdsOf(configuration: DeviceConfiguration): Set<string> {
  return new Set(widgetsById(configuration).keys())
}

const NESTED_KEYS = new Set(['id', 'widgets', 'pages'])

function diffValue(
  widget: string,
  path: string,
  base: unknown,
  edited: unknown,
  patches: TemplatePatch[]
): void {
  if (sameValue(base, edited)) return
  if (isRecord(base) && isRecord(edited)) {
    const keys = new Set([...Object.keys(base), ...Object.keys(edited)])
    for (const key of keys) {
      if (path === '' && NESTED_KEYS.has(key)) continue
      diffValue(widget, path === '' ? key : `${path}.${key}`, base[key], edited[key], patches)
    }
    return
  }
  patches.push({ widget, path, value: edited === undefined ? null : structuredClone(edited) })
}

export function diffAgainstBase(
  base: DeviceConfiguration,
  edited: DeviceConfiguration
): SettingsDiff {
  const before = widgetsById(base)
  const after = widgetsById(edited)
  const added = [...after.keys()].filter((id) => !before.has(id))
  const removed = [...before.keys()].filter((id) => !after.has(id))
  const arranged = !sameValue(skeleton(base), skeleton(edited))
  const patches: TemplatePatch[] = []
  for (const [id, widget] of before) {
    const other = after.get(id)
    if (other) diffValue(id, '', widget, other, patches)
  }
  return {
    patches,
    structural: {
      added,
      removed,
      other: arranged && added.length === 0 && removed.length === 0
    }
  }
}

export function hasStructuralChange(change: StructuralChange): boolean {
  return change.added.length > 0 || change.removed.length > 0 || change.other
}

export function sameStructuralChange(left: StructuralChange, right: StructuralChange): boolean {
  return sameValue(left, right)
}

export function choicePreview(
  base: DeviceConfiguration,
  options: TemplateOption[],
  optionId: string,
  choiceId: string
): DeviceConfiguration {
  const view = structuredClone(base)
  applyOptions(view, options, { [optionId]: choiceId })
  return view
}

export function withFirstPages(
  base: DeviceConfiguration,
  patches: readonly TemplatePatch[]
): DeviceConfiguration {
  const rotations = patches.filter((patch) => patch.first_loop_page !== undefined)
  if (rotations.length === 0) return base
  const view = structuredClone(base)
  const only: TemplateOption = {
    id: 'rotation',
    name: '',
    choices: [{ id: 'rotation', name: '', patches: rotations }]
  }
  applyOptions(view, [only], { rotation: 'rotation' })
  return view
}

export function firstPageOf(choice: TemplateOptionChoice, slot: string): number | undefined {
  return choice.patches.find((patch) => patch.widget === slot && patch.first_loop_page !== undefined)
    ?.first_loop_page
}

export function setFirstPage(
  patches: readonly TemplatePatch[],
  slot: string,
  page: number | undefined
): TemplatePatch[] {
  const rest = patches.filter(
    (patch) => !(patch.widget === slot && patch.first_loop_page !== undefined)
  )
  return page === undefined ? rest : [{ widget: slot, first_loop_page: page }, ...rest]
}

export function missingWidgetProblems(
  base: DeviceConfiguration,
  options: readonly TemplateOption[]
): SettingsProblem[] {
  const known = widgetIdsOf(base)
  const problems: SettingsProblem[] = []
  for (const option of options) {
    for (const choice of option.choices) {
      const widgets = [...new Set(choice.patches.map((patch) => patch.widget))].filter(
        (id) => !known.has(id)
      )
      if (widgets.length > 0) problems.push({ option: option.name, choice: choice.name, widgets })
    }
  }
  return problems
}

export function settingsProblems(
  base: DeviceConfiguration,
  options: readonly TemplateOption[]
): SettingsProblem[] {
  const problems = missingWidgetProblems(base, options)
  const baseResult = validateDraft(base, PITRIG_BOARD_IDS).draft
  const baseError = baseResult.ok ? undefined : baseResult.error
  for (const option of options) {
    for (const choice of option.choices.slice(1)) {
      if (choice.patches.length === 0) continue
      const view = choicePreview(base, [...options], option.id, choice.id)
      const result = validateDraft(view, PITRIG_BOARD_IDS).draft
      if (!result.ok && !sameValue(result.error, baseError)) {
        problems.push({ option: option.name, choice: choice.name, error: result.error })
      }
    }
  }
  return problems
}
