import { create } from 'zustand'

interface LayerOpenStore {
  opened: Record<string, boolean>
  query: string
  slotsOnly: boolean
  toggle: (id: string) => void
  open: (ids: readonly string[]) => void
  setQuery: (query: string) => void
  setSlotsOnly: (slotsOnly: boolean) => void
}

export const useLayerOpenStore = create<LayerOpenStore>((set) => ({
  opened: {},
  query: '',
  slotsOnly: false,
  toggle: (id) => set((current) => ({ opened: { ...current.opened, [id]: !current.opened[id] } })),
  open: (ids) =>
    set((current) => {
      if (ids.every((id) => current.opened[id])) return current
      return { opened: { ...current.opened, ...Object.fromEntries(ids.map((id) => [id, true])) } }
    }),
  setQuery: (query) => set({ query }),
  setSlotsOnly: (slotsOnly) => set({ slotsOnly })
}))
