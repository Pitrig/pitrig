import { documentsDiffering } from '@shared/configuration-documents'
import type { DeviceConfiguration } from '@shared/device'
import { sameValue } from '@shared/template-settings'
import {
  baseOf,
  focusKey,
  settingsSnapshot,
  settingsUnsaved,
  useTemplateSettingsStore,
  type FocusHistory,
  type SettingsSnapshot,
  type WholeTemplate
} from '@/features/configuration/editor/template-settings'

const MAXIMUM_HISTORY_ENTRIES = 100

interface DraftState {
  draft?: DeviceConfiguration
  savedDraft?: DeviceConfiguration
  savedBoard?: DeviceConfiguration
  activeConfiguration?: DeviceConfiguration
  hasLocalDraft: boolean
  draftFileName?: string
  modulesOrigin: symbol
  past: DeviceConfiguration[]
  future: DeviceConfiguration[]
  editDepth: number
  editRecorded: boolean
}

interface DraftContext {
  fileName?: string
  modulesOrigin: symbol
  savedDraft?: DeviceConfiguration
  savedBoard?: DeviceConfiguration
  settings: SettingsSnapshot
}

const contexts = new WeakMap<DeviceConfiguration, DraftContext>()

type SavedState = Pick<
  DraftState,
  'hasLocalDraft' | 'draft' | 'savedDraft' | 'savedBoard' | 'activeConfiguration'
>

export function withPast(
  past: readonly DeviceConfiguration[],
  draft: DeviceConfiguration
): DeviceConfiguration[] {
  return [...past, draft].slice(-MAXIMUM_HISTORY_ENTRIES)
}

export function stepsStillValid(
  { past, future, left }: FocusHistory,
  now: WholeTemplate
): FocusHistory {
  if (sameValue(left, now)) return { past, future }
  const fields = now.base?.own_fields
  const differs = (step: DeviceConfiguration): boolean => !sameValue(step.own_fields, fields)
  const next = future.findIndex(differs)
  return {
    past: past.slice(past.map(differs).lastIndexOf(true) + 1),
    future: next < 0 ? future : future.slice(0, next)
  }
}

export function isUnsaved(state: SavedState): boolean {
  const document = baseOf(state.draft)
  if (!state.hasLocalDraft || document === undefined) return false
  return document !== state.savedDraft || settingsUnsaved() || boardLostDraft(state)
}

function boardLostDraft({ savedBoard, activeConfiguration }: SavedState): boolean {
  if (!savedBoard || savedBoard.board !== activeConfiguration?.board) return false
  return documentsDiffering(savedBoard, activeConfiguration).length > 0
}

export function newModulesOrigin(): symbol {
  return Symbol('modules')
}

function originAfter(
  { draft, modulesOrigin }: Pick<DraftState, 'draft' | 'modulesOrigin'>,
  next: DeviceConfiguration
): symbol {
  const isKept = draft !== undefined && !documentsDiffering(next, draft).includes('modules')
  return isKept ? modulesOrigin : newModulesOrigin()
}

export function adoptedDraft(
  current: DraftState,
  draft: DeviceConfiguration,
  savedBoard: DeviceConfiguration
): Partial<DraftState> {
  return {
    draft,
    savedDraft: draft,
    savedBoard,
    draftFileName: undefined,
    modulesOrigin: originAfter(current, draft),
    hasLocalDraft: true,
    past: current.past,
    future: [],
    editDepth: 0,
    editRecorded: false
  }
}

function contextOf(state: DraftState): DraftContext {
  return {
    fileName: state.draftFileName,
    modulesOrigin: state.modulesOrigin,
    savedDraft: state.savedDraft,
    savedBoard: state.savedBoard,
    settings: settingsSnapshot()
  }
}

function underChoice(current: DraftState): DraftState {
  const draft = baseOf(current.draft)
  if (draft === current.draft) return current
  const { histories, options } = useTemplateSettingsStore.getState()
  const kept = histories[focusKey(undefined)]
  const past = kept && draft ? stepsStillValid(kept, { base: draft, options }).past : []
  return { ...current, draft, past, future: [] }
}

export function replaceDraft(
  shown: DraftState,
  next: Pick<DraftState, 'draftFileName' | 'savedDraft' | 'savedBoard'> & {
    draft: DeviceConfiguration
  }
): { change: Partial<DraftState>; lostWork: boolean } {
  const current = underChoice(shown)
  const base = {
    draft: next.draft,
    savedDraft: next.savedDraft,
    savedBoard: next.savedBoard,
    draftFileName: next.draftFileName,
    modulesOrigin: originAfter(current, next.draft),
    hasLocalDraft: true
  }
  if (current.draft === undefined) {
    return {
      change: { ...base, past: current.past, future: [], editDepth: 0, editRecorded: false },
      lostWork: false
    }
  }
  contexts.set(current.draft, contextOf(current))
  return {
    change: {
      ...base,
      past: withPast(current.past, current.draft),
      future: [],
      editRecorded: false
    },
    lostWork: isUnsaved(current)
  }
}

export function withoutDraft(shown: DraftState): Partial<DraftState> | undefined {
  const current = underChoice(shown)
  if (current.draft === undefined) return undefined
  contexts.set(current.draft, contextOf(current))
  return {
    draft: undefined,
    savedDraft: undefined,
    savedBoard: undefined,
    draftFileName: undefined,
    modulesOrigin: newModulesOrigin(),
    hasLocalDraft: false,
    past: withPast(current.past, current.draft),
    future: [],
    editRecorded: false
  }
}

export function stepHistory(
  current: DraftState,
  direction: 'undo' | 'redo'
): { change: Partial<DraftState>; settings?: SettingsSnapshot } | undefined {
  const undoing = direction === 'undo'
  const target = undoing ? current.past.at(-1) : current.future[0]
  if (target === undefined) return undefined
  if (current.draft === undefined && !undoing) return undefined
  const leaving = current.draft === undefined ? [] : [current.draft]
  const history = undoing
    ? { past: current.past.slice(0, -1), future: [...leaving, ...current.future] }
    : { past: [...current.past, ...leaving], future: current.future.slice(1) }
  const restored = contexts.get(target)
  if (restored) contexts.delete(target)
  if (restored && current.draft) contexts.set(current.draft, contextOf(current))
  return {
    change: {
      ...history,
      draft: target,
      hasLocalDraft: true,
      ...(restored
        ? {
            draftFileName: restored.fileName,
            modulesOrigin: restored.modulesOrigin,
            savedDraft: restored.savedDraft,
            savedBoard: restored.savedBoard
          }
        : {})
    },
    settings: restored?.settings
  }
}
