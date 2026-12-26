import { withRenamedFields } from '@shared/board-form'
import { allWidgetsOf, arrayOf } from '@shared/configuration-access'
import { MAXIMUM_OWN_FIELDS, type LedEffect, type OwnField } from '@shared/configuration-schema'
import type { DeviceConfiguration } from '@shared/device'
import {
  bindingOf,
  freeOwnId,
  readsIn,
  takenOwnIds,
  withOwnFields
} from '@shared/own-fields'
import { widgetSources } from '@shared/telemetry-bindings'
import { ownBinding } from '@shared/telemetry-fields'
import { copiedOwnIds } from '@/features/configuration/editor/copied-widgets'
import {
  baseOf,
  useTemplateSettingsStore
} from '@/features/configuration/editor/template-settings'
import { useDraftStore } from '@/features/device/draft/draft-store'

export function canAddOwnField(draft: DeviceConfiguration | undefined): boolean {
  return draft !== undefined && arrayOf(draft.own_fields).length < MAXIMUM_OWN_FIELDS
}

export function takenInDraft(draft: DeviceConfiguration | undefined): Set<string> {
  const { base, options, carried } = useTemplateSettingsStore.getState()
  return new Set([...takenOwnIds(draft, [options, carried]), ...takenOwnIds(base)])
}

export function closedOwnIds(draft: DeviceConfiguration | undefined): Set<string> {
  return new Set([...takenInDraft(draft), ...copiedOwnIds()])
}

export function trialId(letter: string): string {
  const { draft, runningConfiguration } = useDraftStore.getState()
  const taken = new Set([...closedOwnIds(draft), ...takenOwnIds(runningConfiguration)])
  return freeOwnId(letter, taken) ?? freeOwnId(letter, takenInDraft(draft)) ?? `${letter}0`
}

function newOwnId(letter: string, draft: DeviceConfiguration): string | undefined {
  return freeOwnId(letter, closedOwnIds(draft)) ?? freeOwnId(letter, takenInDraft(draft))
}

export function saveOwnField(field: OwnField, replaced?: string): string | undefined {
  const { draft, setDraft } = useDraftStore.getState()
  if (!draft) return undefined
  const fields = arrayOf(draft.own_fields)
  const letter = field.id?.slice(0, 1) ?? ''
  const id = replaced?.startsWith(letter) ? replaced : newOwnId(letter, draft)
  if (id === undefined || (replaced === undefined && !canAddOwnField(draft))) return undefined
  const saved = { ...field, id }
  const next = fields.some((own) => own.id === replaced)
    ? fields.map((own) => (own.id === replaced ? saved : own))
    : [...fields, saved]
  const names = new Map(
    replaced === undefined || replaced === id ? [] : [[ownBinding(replaced), ownBinding(id)]]
  )
  setDraft(withOwnFields(withRenamedFields(draft, names), next))
  return bindingOf(saved)
}

export function removeOwnField(id: string | undefined): void {
  const { draft, setDraft } = useDraftStore.getState()
  if (!draft) return
  setDraft(withOwnFields(draft, arrayOf(draft.own_fields).filter((own) => own.id !== id)))
}

function readsOf(effect: LedEffect): (string | undefined)[] {
  return [
    effect.source?.binding,
    effect.condition_source?.binding,
    ...arrayOf(effect.conditions).map(({ binding }) => binding)
  ]
}

function settingsReading(binding: string): number {
  const { options, carried } = useTemplateSettingsStore.getState()
  const patches = options.flatMap(({ choices }) => choices).flatMap((choice) => choice.patches)
  const pages = [...(carried?.pages ?? []), ...(carried?.alerts ?? [])]
  return [...patches, ...pages].filter((part) => readsIn(part, binding)).length
}

export function readersOf(draft: DeviceConfiguration | undefined, binding: string): number {
  const document = baseOf(draft)
  const widgets = allWidgetsOf(document).map((widget) => widgetSources(widget).map((source) => source.binding))
  const layers = arrayOf(document?.hardware).flatMap((device) => arrayOf(device.effects).map(readsOf))
  const groups = arrayOf(document?.led_groups).map((group) =>
    arrayOf(group.conditions).map((rule) => rule.binding)
  )
  const rules = arrayOf(document?.dashboard?.controls?.rules).map((rule) => [rule.source?.binding])
  const reads = [...widgets, ...layers, ...groups, ...rules]
  return reads.filter((names) => names.includes(binding)).length + settingsReading(binding)
}
