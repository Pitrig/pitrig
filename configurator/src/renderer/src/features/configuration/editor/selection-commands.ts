import { childArraysOf, widgetsOf } from '@shared/configuration-access'
import type { WidgetConfiguration } from '@shared/configuration-schema'
import type { DeviceConfiguration } from '@shared/device'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { withEditGroup } from '@/features/device/edit-group'
import { copyWidgets } from './clipboard'
import { activeScreen } from './document'
import { copyOrderOf } from './selection-tree'
import { useDashboardEditorStore, type WidgetSelection } from './store'
import { deleteWidget, duplicateWidget } from './widgets'

export function duplicateSelection(
  ids: readonly string[],
  display: { width: number; height: number }
): void {
  withEditGroup(() => {
    const added = copyOrderOf(useDraftStore.getState().draft, ids)
      .map((id) => duplicateWidget({ type: 'widget', id }, display))
      .filter((entry): entry is Extract<WidgetSelection, { type: 'widget' }> => entry?.type === 'widget')
    if (added.length > 0) useDashboardEditorStore.getState().selectMany(added.map(({ id }) => id))
  })
}

export function copySelection(ids: readonly string[]): void {
  const { draft } = useDraftStore.getState()
  void copyWidgets(draft, copyOrderOf(draft, ids))
}

export function deleteSelection(ids: readonly string[]): void {
  if (ids.length === 0) return
  withEditGroup(() => {
    for (const id of ids) deleteWidget({ type: 'widget', id })
  })
  useDashboardEditorStore.getState().select(undefined)
}

function selectable(widgets: readonly WidgetConfiguration[]): string[] {
  const { hidden, locked } = useDashboardEditorStore.getState()
  return widgets.flatMap((widget) => {
    if (!widget.id || hidden[widget.id] || locked[widget.id]) return []
    return [widget.id, ...childArraysOf(widget).flatMap(selectable)]
  })
}

export function selectAll(configuration: DeviceConfiguration | undefined): void {
  useDashboardEditorStore.getState().selectMany(selectable(widgetsOf(activeScreen(configuration))))
}
