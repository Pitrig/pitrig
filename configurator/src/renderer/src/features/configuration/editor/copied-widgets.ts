import { arrayOf } from '@shared/configuration-access'
import type { OwnField, WidgetConfiguration } from '@shared/configuration-schema'
import { useDraftStore } from '@/features/device/draft/draft-store'

export interface CopiedWidgets {
  widgets: WidgetConfiguration[]
  own_fields?: OwnField[]
  origin?: symbol
}

let copied: CopiedWidgets | undefined

export function keepCopied(widgets: Omit<CopiedWidgets, 'origin'>): void {
  copied = { ...widgets, origin: useDraftStore.getState().modulesOrigin }
}

export function copiedWidgets(): CopiedWidgets | undefined {
  return copied
}

export function isFromThisDraft({ origin }: CopiedWidgets): boolean {
  return origin === useDraftStore.getState().modulesOrigin
}

export function copiedOwnIds(): string[] {
  if (!copied || !isFromThisDraft(copied)) return []
  return arrayOf(copied.own_fields).map(({ id = '' }) => id)
}
