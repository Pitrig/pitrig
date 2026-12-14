import { t } from '@shared/ui-text'
import { useDeviceStore } from '@/features/device/device-store'
import { withEditGroup } from '@/features/device/edit-group'
import { clearNotice, showNotice } from '@/features/notices/notice-store'
import {
  absolutePlacement,
  moveWidgetInto,
  parentContainerId,
  useDashboardEditorStore
} from '../../dashboard-editor'
import { copyWidgetAt } from '../../editor/widgets'
import type { Interaction } from '../canvas-geometry'
import type { CanvasContext } from './canvas-gesture-context'
import { excludedFrom, landingLevel } from './gesture-fields'
import { type DocumentMark, restoreDocument } from './gesture-session'

const REGROUP_SOURCE = 'regroup'
let stopWatching: (() => void) | undefined

function announceRegroup(id: string, from: string | undefined, to: string | undefined): void {
  stopWatching?.()
  const after = useDeviceStore.getState().draft
  showNotice({
    source: REGROUP_SOURCE,
    kind: 'info',
    title:
      to === undefined
        ? t('canvas.gesture.regroupedOut', { widget: id, group: from ?? '' })
        : t('canvas.gesture.regroupedIn', { widget: id, group: to }),
    actions: [{ label: t('canvas.gesture.undo'), run: () => useDeviceStore.getState().undo() }]
  })
  const stop = useDeviceStore.subscribe((state) => {
    if (state.draft === after) return
    clearNotice(REGROUP_SOURCE)
    stop()
    if (stopWatching === stop) stopWatching = undefined
  })
  stopWatching = stop
}

export function settleMove(
  context: CanvasContext,
  interaction: Interaction,
  event: { metaKey: boolean; ctrlKey: boolean },
  pointer: { x: number; y: number }
): void {
  if (interaction.mode !== 'move' || interaction.target.type !== 'widget') return
  if (interaction.followers.length > 0 || event.metaKey || event.ctrlKey) return
  const movedId = interaction.target.id
  const draft = useDeviceStore.getState().draft
  const box = absolutePlacement(draft, movedId)
  const parent = parentContainerId(draft, interaction.target)
  const landing = landingLevel(
    context,
    interaction.placement,
    box,
    excludedFrom(movedId, interaction.followers),
    0,
    parent,
    pointer
  )
  if (landing === parent || !moveWidgetInto(movedId, landing)) return
  announceRegroup(movedId, parent, landing)
}

export function dropAsCopy(mark: DocumentMark | undefined, interaction: Interaction): void {
  if (interaction.target.type !== 'widget') return
  const draft = useDeviceStore.getState().draft
  const ids = [interaction.target.id, ...interaction.followers.map((follower) => follower.id)]
  const boxes = ids.map((id) => absolutePlacement(draft, id))
  restoreDocument(mark)
  const added: string[] = []
  withEditGroup(() => {
    ids.forEach((id, index) => {
      const box = boxes[index]
      const copy = box ? copyWidgetAt(id, box) : undefined
      if (copy?.type === 'widget') added.push(copy.id)
    })
  })
  if (added.length > 0) useDashboardEditorStore.getState().selectMany(added)
}
