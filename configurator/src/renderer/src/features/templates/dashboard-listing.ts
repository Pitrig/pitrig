import { BOARD_PROFILES, type PitrigBoardId } from '@shared/device'
import { displayPixels } from '@/features/configuration/board-labels'
import type { TemplateSort } from '@/features/configuration/editor/panel-store'
import type { DashboardTemplateSummary } from '@shared/templates'

export const EVERY_BOARD = ''

export function boardsPresent(entries: readonly DashboardTemplateSummary[]): readonly string[] {
  return [...new Set(entries.map((entry) => entry.board))].sort(
    (left, right) => displayPixels(left) - displayPixels(right)
  )
}

export function effectiveBoard(
  entries: readonly DashboardTemplateSummary[],
  board: string
): string {
  return boardsPresent(entries).includes(board) ? board : EVERY_BOARD
}

export function listedDashboards(
  entries: readonly DashboardTemplateSummary[],
  board: string,
  sort: TemplateSort
): readonly DashboardTemplateSummary[] {
  const byName = (left: DashboardTemplateSummary, right: DashboardTemplateSummary): number =>
    left.name.localeCompare(right.name)
  return entries
    .filter((entry) => board === EVERY_BOARD || entry.board === board)
    .sort((left, right) => {
      const size = displayPixels(left.board) - displayPixels(right.board)
      if (sort === 'name') return byName(left, right) || size
      return size || byName(left, right)
    })
}

export function sameDisplay(left: string, right: string): boolean {
  const first = BOARD_PROFILES[left as PitrigBoardId]?.display
  const second = BOARD_PROFILES[right as PitrigBoardId]?.display
  return Boolean(first && second && first.width === second.width && first.height === second.height)
}

export function splitForBoard(
  entries: readonly DashboardTemplateSummary[],
  board: string | undefined
): { mine: readonly DashboardTemplateSummary[]; others: readonly DashboardTemplateSummary[] } {
  if (!board) return { mine: [], others: entries }
  return {
    mine: entries.filter((entry) => sameDisplay(entry.board, board)),
    others: entries.filter((entry) => !sameDisplay(entry.board, board))
  }
}

function starterRank(entry: DashboardTemplateSummary, board: string): number {
  const bundled = entry.origin === 'bundled' ? 0 : 1
  if (entry.board === board) return bundled
  if (sameDisplay(entry.board, board)) return 2 + bundled
  return 4 + bundled
}

export function bestStarters(
  entries: readonly DashboardTemplateSummary[],
  board: string,
  count: number
): readonly DashboardTemplateSummary[] {
  return [...entries]
    .filter((entry) => displayPixels(entry.board) !== Number.MAX_SAFE_INTEGER)
    .sort(
      (left, right) =>
        starterRank(left, board) - starterRank(right, board) ||
        left.name.localeCompare(right.name)
    )
    .slice(0, count)
}
