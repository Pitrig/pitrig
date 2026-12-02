import { create } from 'zustand'

const STORAGE_KEY = 'pitrig.preview.sampleValues'

function restore(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== 'off'
  } catch {
    return true
  }
}

interface SampleValuesStore {
  enabled: boolean
  setEnabled: (enabled: boolean) => void
}

export const useSampleValuesStore = create<SampleValuesStore>((set) => ({
  enabled: restore(),
  setEnabled: (enabled) => set({ enabled })
}))

useSampleValuesStore.subscribe((state) => {
  try {
    window.localStorage.setItem(STORAGE_KEY, state.enabled ? 'on' : 'off')
  } catch {
  }
})
