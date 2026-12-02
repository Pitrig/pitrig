import { useMemo } from 'react'
import { create } from 'zustand'

import { useDashboardEditorStore } from '../editor/store'

interface SlotPeekStore {
  hovered?: string
  peek?: { id: string; page: number }
  hover: (id: string | undefined) => void
  show: (id: string, page: number) => void
  end: (id: string) => void
}

export const useSlotPeekStore = create<SlotPeekStore>((set) => ({
  hover: (hovered) => set((current) => (current.hovered === hovered ? current : { hovered })),
  show: (id, page) =>
    set((current) =>
      current.peek?.id === id && current.peek.page === page ? current : { peek: { id, page } }
    ),
  end: (id) => set((current) => (current.peek?.id === id ? { peek: undefined } : current))
}))

export function useOutlinedSlot(): string | undefined {
  return useSlotPeekStore((state) => state.peek?.id ?? state.hovered)
}

export function useShownPages(): Record<string, number> {
  const slotPage = useDashboardEditorStore((state) => state.slotPage)
  const id = useSlotPeekStore((state) => state.peek?.id)
  const page = useSlotPeekStore((state) => state.peek?.page)
  return useMemo(
    () => (id === undefined || page === undefined ? slotPage : { ...slotPage, [id]: page }),
    [slotPage, id, page]
  )
}
