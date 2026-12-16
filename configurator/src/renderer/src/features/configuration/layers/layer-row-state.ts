import { useDraftStore } from '@/features/device/draft/draft-store'
import { findWidget, stackRankOf, type DropRelation } from '../dashboard-editor'

export type Dragged = string[]

export interface DropTarget {
  id: string
  band: DropRelation
  page?: number
}

export interface RowState {
  dragged?: Dragged
  setDragged: (dragged?: Dragged) => void
  renaming?: string
  setRenaming: (id?: string) => void
  dropTarget?: DropTarget
  setDropTarget: (target?: DropTarget) => void
  openMenu: (event: React.MouseEvent, id: string) => void
}

export function areSiblings(
  draft: ReturnType<typeof useDraftStore.getState>['draft'],
  first: string,
  second: string
): boolean {
  const left = findWidget(draft, first)
  const right = findWidget(draft, second)
  if (!left || !right || left.screenIndex !== right.screenIndex) return false
  return left.path.slice(0, -1).join() === right.path.slice(0, -1).join()
}

export function dropOrder(
  draft: ReturnType<typeof useDraftStore.getState>['draft'],
  ids: readonly string[],
  band: DropRelation
): string[] {
  const ascending = [...ids].sort(
    (left, right) => stackRankOf(draft, left) - stackRankOf(draft, right)
  )
  return band === 'above' ? ascending.reverse() : ascending
}
