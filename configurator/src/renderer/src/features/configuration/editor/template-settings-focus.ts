import type { DeviceConfiguration } from '@shared/device'
import type { TemplatePatch } from '@shared/template-parts'
import {
  choicePreview,
  diffAgainstBase,
  sameStructuralChange,
  sameValue,
  setFirstPage,
  withFirstPages
} from '@shared/template-settings'
import { useDeviceStore } from '@/features/device/device-store'
import { updateChoice } from './template-settings-edits'
import { focusKey, useTemplateSettingsStore, type ChoiceFocus } from './template-settings'

let applying = false
let scheduled = false

function show(
  draft: DeviceConfiguration,
  history: { past: DeviceConfiguration[]; future: DeviceConfiguration[] }
): void {
  applying = true
  useDeviceStore.setState({
    draft,
    hasLocalDraft: true,
    past: history.past,
    future: history.future,
    editDepth: 0,
    editRecorded: false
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
  const draft = useDeviceStore.getState().draft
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
  const device = useDeviceStore.getState()
  const base = settings.focus ? settings.base : device.draft
  if (!base) return
  const histories = {
    ...settings.histories,
    [focusKey(settings.focus)]: { past: device.past, future: device.future }
  }
  const view = next ? choicePreview(base, settings.options, next.optionId, next.choiceId) : base
  show(view, histories[focusKey(next)] ?? { past: [], future: [] })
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
  return focus ? base : useDeviceStore.getState().draft
}

function schedule(): void {
  if (scheduled) return
  scheduled = true
  requestAnimationFrame(recordNow)
}

useDeviceStore.subscribe((state, previous) => {
  if (applying || state.draft === previous.draft) return
  if (useTemplateSettingsStore.getState().focus) schedule()
})
