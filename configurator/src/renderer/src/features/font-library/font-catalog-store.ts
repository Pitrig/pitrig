import { create } from 'zustand'

import type { FontCatalogFamily, FontVariant } from '@shared/font-library'

import { catalogFontFamily, registerCatalogFace } from './font-face-store'
import { t } from '@shared/ui-text'

const MAXIMUM_CONCURRENT_PREVIEWS = 4

type PreviewState = 'loading' | 'ready' | 'unavailable'

interface FontCatalogState {
  families: FontCatalogFamily[]
  loaded: boolean
  failed: boolean
  previews: Readonly<Record<string, PreviewState>>
  previewIds: Readonly<Record<string, string>>
  tabular: Readonly<Record<string, boolean>>
  load: () => Promise<void>
  requestPreview: (family: string) => void
}

let active = 0
const queue: string[] = []

export const useFontCatalogStore = create<FontCatalogState>((set, get) => ({
  families: [],
  loaded: false,
  failed: false,
  previews: {},
  previewIds: {},
  tabular: {},
  load: async () => {
    if (get().loaded) return
    set({ failed: false })
    const families = await window.pitrig.listFontCatalog().catch(() => undefined)
    if (!families) {
      set({ failed: true })
      return
    }
    set({ families, loaded: true })
  },
  requestPreview: (family) => {
    if (get().previews[family]) return
    set((state) => ({ previews: { ...state.previews, [family]: 'loading' } }))
    queue.push(family)
    void drain(set)
  }
}))

type SetState = (
  updater: (state: FontCatalogState) => Partial<FontCatalogState>
) => void

async function drain(set: SetState): Promise<void> {
  while (active < MAXIMUM_CONCURRENT_PREVIEWS) {
    const family = queue.shift()
    if (family === undefined) return
    active += 1
    void preview(family, set).finally(() => {
      active -= 1
      void drain(set)
    })
  }
}

async function preview(family: string, set: SetState): Promise<void> {
  const result = await window.pitrig.previewFontCatalogFace({ family }).catch(() => undefined)
  if (!result) {
    set((state) => ({ previews: { ...state.previews, [family]: 'unavailable' } }))
    return
  }
  const registered = await registerCatalogFace(result.id, result.bytes)
  set((state) => ({
    previews: { ...state.previews, [family]: registered ? 'ready' : 'unavailable' },
    previewIds: { ...state.previewIds, [family]: result.id },
    ...(result.tabularDigits === undefined
      ? {}
      : { tabular: { ...state.tabular, [family]: result.tabularDigits } })
  }))
}

export function catalogPreviewFamily(
  previews: Readonly<Record<string, PreviewState>>,
  previewIds: Readonly<Record<string, string>>,
  family: string
): string | undefined {
  const id = previewIds[family]
  return previews[family] === 'ready' && id ? catalogFontFamily(id) : undefined
}

const WEIGHT_NAMES: Readonly<Record<string, string>> = {
  '100': t('fonts.weights.thin'),
  '200': t('fonts.weights.extraLight'),
  '300': t('fonts.weights.light'),
  '400': t('fonts.weights.regular'),
  '500': t('fonts.weights.medium'),
  '600': t('fonts.weights.semiBold'),
  '700': t('fonts.weights.bold'),
  '800': t('fonts.weights.extraBold'),
  '900': t('fonts.weights.black')
}

export function variantLabel(variant: FontVariant): string {
  const italic = variant.endsWith('italic')
  const weight = italic ? variant.slice(0, -'italic'.length) : variant
  const name = WEIGHT_NAMES[weight] ?? weight
  return italic ? t('fonts.weights.italic', { weight: name }) : name
}
