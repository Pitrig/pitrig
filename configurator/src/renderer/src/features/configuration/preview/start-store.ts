import { create } from 'zustand'

interface StartStore {
  dismissed: boolean
  dismiss: () => void
  reset: () => void
}

export const useStartStore = create<StartStore>((set) => ({
  dismissed: false,
  dismiss: () => set({ dismissed: true }),
  reset: () => set({ dismissed: false })
}))
