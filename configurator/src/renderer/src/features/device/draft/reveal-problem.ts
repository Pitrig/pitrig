import { screensOf } from '@shared/configuration-access'
import { useWorkspaceStore } from '@/app/workspace/workspace-store'
import { ancestorsOf, findWidget } from '@/features/configuration/editor/document'
import { useDashboardEditorStore } from '@/features/configuration/editor/store'
import { useDeviceStore } from '../device-store'

export function revealWidget(id: string): boolean {
  const configuration = useDeviceStore.getState().draft
  const location = findWidget(configuration, id)
  if (!location) return false
  const workspace = useWorkspaceStore.getState()
  workspace.setTab('dashboard')
  workspace.setDashboardView('canvas')
  const editor = useDashboardEditorStore.getState()
  const screens = screensOf(configuration).length
  if (location.screenIndex < screens) editor.setActiveScreen(location.screenIndex)
  else editor.setActiveLayer(location.screenIndex - screens)
  const containers = ancestorsOf(configuration, location)
  let cursor = 0
  const ids: string[] = []
  for (const container of containers) {
    cursor += 1
    if (container.id) ids.push(container.id)
    if (container.type !== 'slot') continue
    if (container.id) editor.setSlotPage(container.id, location.path[cursor] ?? 0)
    cursor += 1
  }
  editor.expand(ids)
  editor.setDrillIn(containers.at(-1)?.id)
  editor.select({ type: 'widget', id })
  return true
}
