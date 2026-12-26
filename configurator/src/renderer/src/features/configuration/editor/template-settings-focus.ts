import { withRenamedFields } from '@shared/board-form'
import { arrayOf } from '@shared/configuration-access'
import type { DeviceConfiguration } from '@shared/device'
import { renamedOwnFields, withOwnFields, withRenamedReads } from '@shared/own-fields'
import type { TemplatePatch } from '@shared/template-parts'
import {
  choicePreview,
  diffAgainstBase,
  sameStructuralChange,
  sameValue,
  setFirstPage,
  withFirstPages
} from '@shared/template-settings'
import { stepsStillValid } from '@/features/device/draft/draft-history'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { updateChoice } from './template-settings-edits'
import { focusKey, useTemplateSettingsStore, type ChoiceFocus } from './template-settings'

let applying = false
let scheduled = false

function show(
  draft: DeviceConfiguration,
  history: { past: DeviceConfiguration[]; future: DeviceConfiguration[] }
): void {
  applying = true
  useDraftStore.getState().restoreHistory({
    draft,
    past: history.past,
    future: history.future,
    local: true
  })
  applying = false
}

function currentChoicePatches(): TemplatePatch[] {
  const { focus, options } = useTemplateSettingsStore.getState()
  if (!focus) return []
  return (
    options
      .find((option) => option.id === focus.optionId)
      ?.choices.find((choice) => choice.id === focus.choiceId)?.patches ?? []
  )
}

export function recordNow(): void {
  scheduled = false
  const { focus, base } = useTemplateSettingsStore.getState()
  const draft = useDraftStore.getState().draft
  if (!focus || !base || !draft) return
  const kept = currentChoicePatches().filter((patch) => patch.first_loop_page !== undefined)
  const diff = diffAgainstBase(withFirstPages(base, kept), draft)
  const patches = [...kept, ...diff.patches]
  const store = useTemplateSettingsStore.getState()
  if (!sameValue(patches, currentChoicePatches())) {
    useTemplateSettingsStore.setState({
      options: updateChoice(store.options, focus.optionId, focus.choiceId, (choice) => ({
        ...choice,
        patches
      }))
    })
  }
  if (!sameStructuralChange(diff.structural, store.structural)) {
    useTemplateSettingsStore.setState({ structural: diff.structural })
  }
}

export function focusChoice(next: ChoiceFocus | undefined): void {
  recordNow()
  const settings = useTemplateSettingsStore.getState()
  if (focusKey(settings.focus) === focusKey(next)) return
  const device = useDraftStore.getState()
  const base = settings.focus ? settings.base : device.draft
  if (!base) return
  const left = { base, options: settings.options }
  const histories = {
    ...settings.histories,
    [focusKey(settings.focus)]: { past: device.past, future: device.future, left }
  }
  const view = next ? choicePreview(base, settings.options, next.optionId, next.choiceId) : base
  show(view, stepsStillValid(histories[focusKey(next)] ?? { past: [], future: [] }, left))
  useTemplateSettingsStore.setState({
    focus: next,
    base: next ? base : undefined,
    structural: { added: [], removed: [], other: false },
    histories
  })
}

export function setStartPage(slot: string, page: number | undefined): void {
  recordNow()
  const { focus, base, options } = useTemplateSettingsStore.getState()
  if (!focus || !base) return
  const next = updateChoice(options, focus.optionId, focus.choiceId, (choice) => ({
    ...choice,
    patches: setFirstPage(choice.patches, slot, page)
  }))
  useTemplateSettingsStore.setState({ options: next })
  show(choicePreview(base, next, focus.optionId, focus.choiceId), { past: [], future: [] })
}

export function dashboardForSave(): DeviceConfiguration | undefined {
  recordNow()
  const { focus, base } = useTemplateSettingsStore.getState()
  return focus ? base : useDraftStore.getState().draft
}

function followOwnFields(
  before: DeviceConfiguration | undefined,
  after: DeviceConfiguration | undefined
): void {
  const names = renamedOwnFields(before?.own_fields, after?.own_fields)
  const { base, options, carried } = useTemplateSettingsStore.getState()
  if (names.size > 0 && (options.length > 0 || carried)) {
    useTemplateSettingsStore.setState({
      options: withRenamedReads(options, names),
      carried: withRenamedReads(carried, names)
    })
  }
  if (base && !sameValue(base.own_fields, after?.own_fields)) {
    const followed = withOwnFields(withRenamedFields(base, names), arrayOf(after?.own_fields))
    useTemplateSettingsStore.setState({ base: followed })
  }
}

function schedule(): void {
  if (scheduled) return
  scheduled = true
  requestAnimationFrame(recordNow)
}

useDraftStore.subscribe((state, previous) => {
  if (applying || state.draft === previous.draft) return
  followOwnFields(previous.draft, state.draft)
  if (useTemplateSettingsStore.getState().focus) schedule()
})
