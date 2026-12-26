import { create } from 'zustand'

import type { DeviceConfiguration } from '@shared/device'
import type { TemplateOption, TemplateParts } from '@shared/template-parts'
import { NO_STRUCTURAL_CHANGE, type StructuralChange } from '@shared/template-settings'

export interface ChoiceFocus {
  optionId: string
  choiceId: string
}

export interface WholeTemplate {
  base?: DeviceConfiguration
  options: TemplateOption[]
}

export interface FocusHistory {
  past: DeviceConfiguration[]
  future: DeviceConfiguration[]
  left?: WholeTemplate
}

type Carried = Omit<TemplateParts, 'options'>

export interface SettingsSnapshot {
  options: TemplateOption[]
  savedOptions: TemplateOption[]
  carried?: Carried
}

interface TemplateSettingsStore extends SettingsSnapshot {
  focus?: ChoiceFocus
  base?: DeviceConfiguration
  structural: StructuralChange
  histories: Record<string, FocusHistory>
  setOptions: (update: (options: TemplateOption[]) => TemplateOption[]) => void
  load: (parts?: TemplateParts, loaded?: { unsaved?: boolean }) => void
  restore: (snapshot: SettingsSnapshot) => void
  markSaved: () => void
  reset: () => void
}

const NO_OPTIONS: TemplateOption[] = []

const UNFOCUSED = {
  focus: undefined,
  base: undefined,
  structural: NO_STRUCTURAL_CHANGE,
  histories: {}
}

const EMPTY = { options: NO_OPTIONS, savedOptions: NO_OPTIONS, carried: undefined, ...UNFOCUSED }

export const useTemplateSettingsStore = create<TemplateSettingsStore>((set) => ({
  ...EMPTY,
  setOptions: (update) => set((current) => ({ options: update(current.options) })),
  load: (parts, loaded) => {
    const options = parts?.options ? structuredClone(parts.options) : NO_OPTIONS
    set({
      ...UNFOCUSED,
      options,
      savedOptions: loaded?.unsaved ? NO_OPTIONS : options,
      carried: parts ? carriedOf(parts) : undefined
    })
  },
  restore: (snapshot) => set({ ...EMPTY, ...snapshot }),
  markSaved: () => set((current) => ({ savedOptions: current.options })),
  reset: () => set(EMPTY)
}))

export function settingsSnapshot(): SettingsSnapshot {
  const { options, savedOptions, carried } = useTemplateSettingsStore.getState()
  return { options, savedOptions, carried }
}

export function settingsUnsaved(): boolean {
  const { options, savedOptions } = useTemplateSettingsStore.getState()
  return options !== savedOptions && options.length + savedOptions.length > 0
}

export function baseOf(draft: DeviceConfiguration | undefined): DeviceConfiguration | undefined {
  const { focus, base } = useTemplateSettingsStore.getState()
  return focus && base ? base : draft
}

function carriedOf(parts: TemplateParts): Carried | undefined {
  if (parts.pages.length === 0 && parts.alerts.length === 0) return undefined
  const rest: Partial<TemplateParts> = { ...parts }
  delete rest.options
  return rest as Carried
}

export function focusKey(focus: ChoiceFocus | undefined): string {
  return focus ? `${focus.optionId}/${focus.choiceId}` : 'base'
}

export function settingsForSave(): TemplateParts | { options: TemplateOption[] } | undefined {
  const { options, carried } = useTemplateSettingsStore.getState()
  if (options.length === 0 && !carried) return undefined
  return carried ? { ...carried, options } : { options }
}
