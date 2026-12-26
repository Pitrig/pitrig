import { create } from 'zustand'

import type { OwnField, WidgetConfiguration } from '@shared/configuration-schema'
import { useTemplateSettingsStore } from './template-settings'

export type WidgetSelection =
  | { type: 'screen' }
  | { type: 'widget'; id: string }

export type CanvasTool = 'select' | WidgetConfiguration['type'] | 'tap_zone'

export interface PendingInsert {
  widget: WidgetConfiguration
  own_fields?: OwnField[]
  label: string
}

interface EditorView {
  zoom: number
  panX: number
  panY: number
}

const DEFAULT_EDITOR_VIEW: EditorView = {
  zoom: 1,
  panX: 0,
  panY: 0
}

export const MINIMUM_ZOOM = 0.25
export const MAXIMUM_ZOOM = 8

interface DashboardEditorStore {
  selection?: WidgetSelection
  selectedIds: string[]
  activeScreenIndex: number
  activeLayerIndex?: number
  view: EditorView
  locked: Record<string, boolean>
  hidden: Record<string, boolean>
  collapsed: Record<string, boolean>
  slotPage: Record<string, number>
  lastSlot?: string
  drillIn?: string
  defaultFontFamily?: string
  activeTool: CanvasTool
  toolSticky: boolean
  setActiveTool: (tool: CanvasTool, sticky?: boolean) => void
  pendingInsert?: PendingInsert
  beginInsert: (insert: PendingInsert) => void
  cancelInsert: () => void
  setDefaultFontFamily: (family: string) => void
  select: (selection?: WidgetSelection) => void
  extendSelection: (id: string) => void
  selectMany: (ids: readonly string[]) => void
  setActiveScreen: (index: number) => void
  setActiveLayer: (index: number) => void
  keepSurfaceWithin: (screens: number, layers: number) => void
  setSlotPage: (slotId: string, page: number) => void
  resetSlotPages: (ids: readonly string[]) => void
  setDrillIn: (containerId?: string) => void
  setView: (patch: Partial<EditorView>) => void
  toggleLocked: (id: string) => void
  toggleHidden: (id: string) => void
  toggleCollapsed: (id: string) => void
  expand: (ids: readonly string[]) => void
  renameId: (from: string, to: string) => void
  resetEditorState: () => void
}

export const useDashboardEditorStore = create<DashboardEditorStore>((set) => ({
  selectedIds: [],
  activeScreenIndex: 0,
  view: DEFAULT_EDITOR_VIEW,
  locked: {},
  hidden: {},
  collapsed: {},
  slotPage: {},
  activeTool: 'select',
  toolSticky: false,
  setActiveTool: (tool, sticky = false) =>
    set({ activeTool: tool, toolSticky: sticky && tool !== 'select', pendingInsert: undefined }),
  beginInsert: (pendingInsert) => set({ pendingInsert, activeTool: 'select', toolSticky: false }),
  cancelInsert: () => set({ pendingInsert: undefined }),
  setDefaultFontFamily: (family) => set({ defaultFontFamily: family }),
  select: (selection) =>
    set({
      selection,
      selectedIds: selection?.type === 'widget' ? [selection.id] : []
    }),
  extendSelection: (id) =>
    set((current) => {
      const selected = current.selectedIds.includes(id)
      const ids = selected
        ? current.selectedIds.filter((entry) => entry !== id)
        : [...current.selectedIds, id]
      const primary = ids[ids.length - 1]
      return {
        selectedIds: ids,
        selection: primary === undefined ? undefined : { type: 'widget', id: primary }
      }
    }),
  selectMany: (ids) =>
    set({
      selectedIds: [...ids],
      selection:
        ids.length === 0 ? { type: 'screen' } : { type: 'widget', id: ids[ids.length - 1]! }
    }),
  setActiveScreen: (index) =>
    set({
      activeScreenIndex: Math.max(index, 0),
      activeLayerIndex: undefined,
      selection: undefined,
      selectedIds: [],
      drillIn: undefined
    }),
  setActiveLayer: (index) =>
    set({
      activeLayerIndex: Math.max(index, 0),
      selection: { type: 'screen' },
      selectedIds: [],
      drillIn: undefined
    }),
  keepSurfaceWithin: (screens, layers) =>
    set((current) => {
      const activeScreenIndex = Math.max(Math.min(current.activeScreenIndex, screens - 1), 0)
      const activeLayerIndex =
        current.activeLayerIndex === undefined || layers === 0
          ? undefined
          : Math.min(current.activeLayerIndex, layers - 1)
      if (
        activeScreenIndex === current.activeScreenIndex &&
        activeLayerIndex === current.activeLayerIndex
      ) {
        return current
      }
      return {
        activeScreenIndex,
        activeLayerIndex,
        selection: activeLayerIndex === undefined ? undefined : { type: 'screen' },
        selectedIds: [],
        drillIn: undefined
      }
    }),
  setSlotPage: (slotId, page) =>
    set((current) => ({
      slotPage: { ...current.slotPage, [slotId]: Math.max(page, 0) },
      lastSlot: slotId
    })),
  resetSlotPages: (ids) =>
    set((current) => {
      const slotPage = { ...current.slotPage }
      for (const id of ids) delete slotPage[id]
      return { slotPage }
    }),
  setDrillIn: (containerId) =>
    set(
      containerId === undefined
        ? { drillIn: undefined }
        : {
            drillIn: containerId,
            selection: { type: 'widget', id: containerId },
            selectedIds: [containerId]
          }
    ),
  setView: (patch) => set((current) => ({ view: { ...current.view, ...patch } })),
  toggleLocked: (id) =>
    set((current) => ({ locked: { ...current.locked, [id]: !current.locked[id] } })),
  toggleHidden: (id) =>
    set((current) => ({ hidden: { ...current.hidden, [id]: !current.hidden[id] } })),
  toggleCollapsed: (id) =>
    set((current) => ({ collapsed: { ...current.collapsed, [id]: !current.collapsed[id] } })),
  expand: (ids) =>
    set((current) => {
      if (ids.every((id) => !current.collapsed[id])) return current
      const collapsed = { ...current.collapsed }
      for (const id of ids) delete collapsed[id]
      return { collapsed }
    }),
  renameId: (from, to) =>
    set((current) => {
      const move = <T,>(record: Record<string, T>): Record<string, T> => {
        const value = record[from]
        if (value === undefined) return record
        const rest = { ...record }
        delete rest[from]
        return { ...rest, [to]: value }
      }
      const selectedIds = current.selectedIds.map((entry) => (entry === from ? to : entry))
      const selection =
        current.selection && current.selection.type !== 'screen' && current.selection.id === from
          ? { ...current.selection, id: to }
          : current.selection
      return {
        selectedIds,
        selection,
        locked: move(current.locked),
        hidden: move(current.hidden),
        collapsed: move(current.collapsed),
        slotPage: move(current.slotPage),
        lastSlot: current.lastSlot === from ? to : current.lastSlot,
        drillIn: current.drillIn === from ? to : current.drillIn
      }
    }),
  resetEditorState: () => {
    useTemplateSettingsStore.getState().reset()
    set({
      selection: undefined,
      selectedIds: [],
      activeScreenIndex: 0,
      activeLayerIndex: undefined,
      locked: {},
      hidden: {},
      collapsed: {},
      slotPage: {},
      lastSlot: undefined,
      drillIn: undefined,
      defaultFontFamily: undefined,
      activeTool: 'select',
      toolSticky: false,
      pendingInsert: undefined,
      view: DEFAULT_EDITOR_VIEW,
    })
  }
}))
