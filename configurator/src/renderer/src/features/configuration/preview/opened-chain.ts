import { ancestorsOf, findWidget } from '../dashboard-editor'
import type { useDraftStore } from '@/features/device/draft/draft-store'

export function openedChain(
  configuration: ReturnType<typeof useDraftStore.getState>['draft'],
  containerId: string
): string[] {
  const location = findWidget(configuration, containerId)
  if (!location) return [containerId]
  return [...ancestorsOf(configuration, location), location.widget]
    .map((widget) => widget.id)
    .filter((id): id is string => id !== undefined)
}
