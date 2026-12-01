import { create } from 'zustand'

import type { DeviceConfiguration } from '@shared/device'
import type { TemplateOption, TemplateParts } from '@shared/template-parts'
import { NO_STRUCTURAL_CHANGE, type StructuralChange } from '@shared/template-settings'

export interface ChoiceFocus {
  optionId: string
  choiceId: string
}

export interface FocusHistory {
  past: DeviceConfiguration[]
  future: DeviceConfiguration[]
}

type Carried = Omit<TemplateParts, 'options'>

interface TemplateSettingsStore {
  options: TemplateOption[]
  carried?: Carried
  focus?: ChoiceFocus
  base?: DeviceConfiguration
  structural: StructuralChange
  histories: Record<string, FocusHistory>
  setOptions: (update: (options: TemplateOption[]) => TemplateOption[]) => void
  load: (parts?: TemplateParts) => void
  reset: () => void
}

export const useTemplateSettingsStore = create<TemplateSettingsStore>((set) => ({
  options: [],
  structural: NO_STRUCTURAL_CHANGE,
  histories: {},
  setOptions: (update) => set((current) => ({ options: update(current.options) })),
  load: (parts) =>
    set({
      options: parts?.options ? structuredClone(parts.options) : [],
      carried: parts ? carriedOf(parts) : undefined,
      focus: undefined,
      base: undefined,
      structural: NO_STRUCTURAL_CHANGE,
      histories: {}
    }),
  reset: () =>
    set({
      options: [],
      carried: undefined,
      focus: undefined,
      base: undefined,
      structural: NO_STRUCTURAL_CHANGE,
      histories: {}
    })
}))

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
