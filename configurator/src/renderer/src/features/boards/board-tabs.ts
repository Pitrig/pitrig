import { UNPLUGGED_TAB_MS, type BoardEntry } from '@shared/boards'
import { shortBoardName } from '@shared/board-names'
import type { PitrigBoardId } from '@shared/device'
import type { DraftOwner } from '@shared/draft-keeper'
import { t } from '@shared/ui-text'
import { compareVersions } from '@shared/version-compare'
import {
  lineOf,
  lineOfSelected,
  unplugged,
  withoutBoard,
  type BoardLine,
  type BoardLinkState
} from './board-state'
import type { WaitingWork } from './boards-store'

export interface BoardTab extends BoardLine {
  owner: DraftOwner
  title: string
  automaticTitle?: string
  port?: string
  selected: boolean
  unsaved: boolean
  updatable: boolean
}

export interface BoardTabsView {
  boards: readonly BoardEntry[]
  waiting: readonly WaitingWork[]
  selected: DraftOwner
  link: BoardLinkState
  unsaved: boolean
  model?: PitrigBoardId
  released?: string
  now: number
}

export function boardTabs(view: BoardTabsView): BoardTab[] {
  const shown = view.boards.filter((entry) => isShown(entry, view))
  const tabs = shown.map((entry) => tabOf(entry, shown, view))
  return [...tabs, ...looseTabs(view, tabs.length > 0)]
}

function isShown({ key, path, goneAt, checking }: BoardEntry, view: BoardTabsView): boolean {
  if (path !== undefined || checking || key === view.selected || waits(key, view)) return true
  return goneAt !== undefined && view.now - goneAt < UNPLUGGED_TAB_MS
}

function waits(owner: DraftOwner, { waiting }: BoardTabsView): boolean {
  return waiting.some((work) => work.owner === owner)
}

function tabOf(entry: BoardEntry, shown: readonly BoardEntry[], view: BoardTabsView): BoardTab {
  const { key, board, name, path, firmware } = entry
  const selected = key === view.selected
  const automaticTitle = board && automaticTitleOf(entry, board, shown, view.boards)
  return {
    ...(selected ? lineOfSelected(entry, view.link) : lineOf(entry)),
    owner: key,
    title: name ?? automaticTitle ?? portName(path),
    automaticTitle,
    port: path,
    selected,
    unsaved: selected ? view.unsaved : waits(key, view),
    updatable: compareVersions(firmware, view.released) === -1
  }
}

function automaticTitleOf(
  entry: BoardEntry,
  model: PitrigBoardId,
  shown: readonly BoardEntry[],
  boards: readonly BoardEntry[]
): string {
  const title = shortBoardName(model)
  if (shown.filter(({ board }) => board === model).length < 2) return title
  const number = boards.filter(({ board }) => board === model).indexOf(entry) + 1
  return `${title} · ${number}`
}

function portName(path = ''): string {
  return path.slice(path.lastIndexOf('/') + 1)
}

function looseTabs(view: BoardTabsView, among: boolean): BoardTab[] {
  const { boards, waiting, selected, model, unsaved } = view
  const isLoose = (owner: DraftOwner): boolean => !boards.some(({ key }) => key === owner)
  const works = waiting.filter(({ owner }) => isLoose(owner))
  const onScreen = selected === undefined ? unsaved && (among || works.length > 0) : isLoose(selected)
  if (onScreen) works.push({ owner: selected, model })
  return works
    .sort((left, right) => placeOf(left.owner).localeCompare(placeOf(right.owner)))
    .map((work) => looseTab(work, view))
}

function placeOf(owner: DraftOwner): string {
  return owner ?? '~'
}

function looseTab({ owner, model }: WaitingWork, view: BoardTabsView): BoardTab {
  const selected = owner === view.selected
  const line = selected ? lineOfSelected(undefined, view.link) : unplugged()
  return {
    ...(owner === undefined ? withoutBoard() : line),
    owner,
    title: model ? shortBoardName(model) : t('boards.tabs.draft'),
    selected,
    unsaved: selected ? view.unsaved : true,
    updatable: false
  }
}
