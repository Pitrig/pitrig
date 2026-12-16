import { allWidgetsOf } from '@shared/configuration-access'
import { WIDGET_ID_CAPACITY } from '@shared/configuration-schema'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { t } from '@shared/ui-text'

export function nameProblem(name: string, current: string): string | undefined {
  const trimmed = name.trim()
  if (trimmed.length === 0) return t('problems.name.empty')
  if (new TextEncoder().encode(trimmed).byteLength >= WIDGET_ID_CAPACITY) {
    return t('problems.name.tooLong', { maximum: WIDGET_ID_CAPACITY - 1 })
  }
  const taken = allWidgetsOf(useDraftStore.getState().draft).some(
    (widget) => widget.id === trimmed && widget.id !== current
  )
  return taken ? t('problems.name.taken', { name: trimmed }) : undefined
}
