import { create } from 'zustand'

import type { SchemeId } from './color-schemes'
import type { FlagLook, LampKind } from './flag-looks'
import type { ItemGroup } from './library-item'
import type { LampFlow } from './library-types'
import type { BarDraft } from './rev-bar/bar-draft'
import type { SetChoice } from './sets/set-types'

export type LibraryTab = 'items' | 'sets' | 'bar'
export type ShownGroup = ItemGroup | 'all'

interface LibraryState {
  tab: LibraryTab
  scheme: SchemeId
  groups: Readonly<Record<LampKind, ShownGroup>>
  look: FlagLook
  flow: LampFlow
  draft: BarDraft | null
  choices: Readonly<Record<string, SetChoice | undefined>>
  showTab: (tab: LibraryTab) => void
  keepScheme: (scheme: SchemeId) => void
  showGroup: (kind: LampKind, group: ShownGroup) => void
  showLook: (look: FlagLook) => void
  showFlow: (flow: LampFlow) => void
  draftBar: (draft: BarDraft | null) => void
  choose: (set: string, choice: SetChoice | undefined) => void
}

export const useLibraryStore = create<LibraryState>((set) => ({
  tab: 'items',
  scheme: 'classic',
  groups: { panel: 'flags', strip: 'revs' },
  look: 'classic',
  flow: 'in',
  draft: null,
  choices: {},
  showTab: (tab) => set({ tab }),
  keepScheme: (scheme) => set({ scheme }),
  showGroup: (kind, group) => set((state) => ({ groups: { ...state.groups, [kind]: group } })),
  showLook: (look) => set({ look }),
  showFlow: (flow) => set({ flow }),
  draftBar: (draft) => set({ draft }),
  choose: (id, choice) => set((state) => ({ choices: { ...state.choices, [id]: choice } }))
}))
