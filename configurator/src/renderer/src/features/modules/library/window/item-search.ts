import type { UiStringKey } from '@shared/ui-string-keys'
import { t } from '@shared/ui-text'
import { looksFor, type FlagLook, type LampKind } from '../flag-looks'
import { CARD_FLAGS } from '../flag-items'
import { lookName } from '../flag-texts'
import type { ItemGroup } from '../library-item'
import type { ShownGroup } from '../library-store'
import { PANEL_GROUPS } from '../panel/panel-items'
import type { AnyItem, FittedItem } from '../place/item-fit'
import { STRIP_GROUPS } from '../strip/strip-items'

export interface ShownCard {
  fitted: FittedItem
  name: string
}

export interface GroupCount {
  group: ShownGroup
  count: number
}

export function groupsFor(kind: LampKind): readonly ItemGroup[] {
  return kind === 'panel' ? PANEL_GROUPS : STRIP_GROUPS
}

export function groupName(group: ShownGroup): string {
  return group === 'all'
    ? t('modules.library.window.all')
    : t(`modules.library.groups.${group}` satisfies UiStringKey)
}

function nameWithLook(kind: LampKind, { name, looks = [] }: AnyItem): string {
  return [name, ...looks.map((look) => lookName(kind, look))].join(' · ')
}

function wears({ looks }: AnyItem, look: FlagLook): boolean {
  return looks === undefined || looks.includes(look)
}

export function looksWorn(kind: LampKind, items: readonly FittedItem[]): readonly FlagLook[] {
  const worn = new Set(items.flatMap(({ item }) => item.looks ?? []))
  return looksFor(kind).filter((look) => worn.has(look))
}

export function lookShown(looks: readonly FlagLook[], wanted: FlagLook): FlagLook {
  return looks.includes(wanted) ? wanted : (looks[0] ?? wanted)
}

export function inGroup(
  items: readonly FittedItem[],
  group: ShownGroup,
  look: FlagLook
): readonly FittedItem[] {
  if (group === 'all') return items
  return items.filter(({ item }) => item.group === group && (group !== 'flags' || wears(item, look)))
}

export function shownGroup(groups: readonly GroupCount[], wanted: ShownGroup): ShownGroup {
  const [first] = groups
  return groups.some(({ group }) => group === wanted) ? wanted : (first?.group ?? wanted)
}

function flagOrder({ item }: FittedItem): number {
  return item.flag ? CARD_FLAGS.indexOf(item.flag) : CARD_FLAGS.length
}

export function cardsIn(
  kind: LampKind,
  items: readonly FittedItem[],
  group: ShownGroup,
  look: FlagLook
): ShownCard[] {
  const found = inGroup(items, group, look)
  if (group !== 'flags') {
    return found.map((fitted) => ({ fitted, name: nameWithLook(kind, fitted.item) }))
  }
  return [...found]
    .sort((one, two) => flagOrder(one) - flagOrder(two))
    .map((fitted) => ({ fitted, name: fitted.item.name }))
}

export function cardsWith(
  kind: LampKind,
  items: readonly FittedItem[],
  query: string
): ShownCard[] {
  const words = query.trim().toLowerCase()
  return items.flatMap((fitted) => {
    const name = nameWithLook(kind, fitted.item)
    const text = `${name} ${fitted.item.note} ${groupName(fitted.item.group)}`.toLowerCase()
    return text.includes(words) ? [{ fitted, name }] : []
  })
}
