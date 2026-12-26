import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'

import { EmptyState } from '@/app/workspace/PageShell'
import { cn } from '@/lib/utils'
import type { HardwareDeviceConfiguration } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { SCHEMES, type SchemeId } from '../color-schemes'
import { lookName, lookNote } from '../flag-texts'
import { useLibraryStore } from '../library-store'
import type { LampFlow } from '../library-types'
import { fittedItems, type FittedItem } from '../place/item-fit'
import type { LampTarget } from '../place/lamp-target'
import { GroupList } from './GroupList'
import { ItemCard } from './ItemCard'
import {
  cardsIn,
  cardsWith,
  groupsFor,
  inGroup,
  lookShown,
  looksWorn,
  shownGroup
} from './item-search'
import { outcomeOf } from './library-actions'
import { Pills } from './Pills'

const FLOWS: readonly { value: LampFlow; label: string }[] = [
  { value: 'in', label: t('modules.library.window.flowIn') },
  { value: 'out', label: t('modules.library.window.flowOut') },
  { value: 'one', label: t('modules.library.window.flowOne') }
]

export function ItemsPage({
  device,
  target,
  scheme,
  onAdd,
  onAdjust,
  onCustom
}: {
  device: HardwareDeviceConfiguration
  target: LampTarget
  scheme: SchemeId
  onAdd: (fitted: FittedItem, name: string) => void
  onAdjust: (item: string) => void
  onCustom: () => void
}): React.JSX.Element {
  const { kind } = target
  const { groups, look: wanted, flow, showGroup, showLook, showFlow } = useLibraryStore()
  const [query, setQuery] = useState('')
  const searching = query.trim() !== ''
  const items = useMemo(() => fittedItems(target, SCHEMES[scheme], flow), [flow, scheme, target])
  const looks = useMemo(() => looksWorn(kind, items), [items, kind])
  const look = lookShown(looks, wanted)
  const counts = useMemo(
    () =>
      [...groupsFor(kind), 'all' as const]
        .map((entry) => ({ group: entry, count: inGroup(items, entry, look).length }))
        .filter(({ count }) => count > 0),
    [items, kind, look]
  )
  const group = shownGroup(counts, groups[kind])
  const cards = useMemo(
    () => (searching ? cardsWith(kind, items, query) : cardsIn(kind, items, group, look)),
    [group, items, kind, look, query, searching]
  )
  const outcomes = useMemo(
    () => cards.map(({ fitted }) => outcomeOf(device, fitted.parts, target)),
    [cards, device, target]
  )

  return (
    <div className="flex min-h-0 flex-1">
      <GroupList
        groups={counts}
        value={searching ? undefined : group}
        onChange={(entry) => {
          setQuery('')
          showGroup(kind, entry)
        }}
        onCustom={onCustom}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex h-8 items-center gap-1.5 rounded-md border bg-background px-2">
            <Search aria-hidden="true" className="size-3.5 text-muted-foreground" />
            <input
              data-autofocus
              aria-label={t('modules.library.window.search')}
              className="w-44 bg-transparent text-xs outline-none"
              placeholder={t('modules.library.window.search')}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          {!searching && group === 'flags' ? (
            <Pills
              label={t('modules.library.window.look')}
              value={look}
              pills={looks.map((value) => ({
                value,
                label: lookName(kind, value),
                title: lookNote(kind, value)
              }))}
              onChange={showLook}
            />
          ) : null}
          {!searching && group === 'revs' && kind === 'strip' ? (
            <Pills
              label={t('modules.library.window.flow')}
              value={flow}
              pills={FLOWS}
              onChange={showFlow}
            />
          ) : null}
        </div>
        {cards.length === 0 ? (
          <EmptyState title={t('modules.library.window.nothingFound')}>
            {t('modules.library.window.tryAnotherWord')}
          </EmptyState>
        ) : (
          <div
            className={cn(
              'grid gap-2',
              kind === 'panel'
                ? 'grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))]'
                : 'grid-cols-[repeat(auto-fill,minmax(15rem,1fr))]'
            )}
          >
            {cards.map(({ fitted, name }, at) => (
              <ItemCard
                key={fitted.item.id}
                fitted={fitted}
                name={name}
                late={at % 2 === 1}
                refused={outcomes[at]?.refused}
                replaces={outcomes[at]?.replaces}
                onAdd={onAdd}
                onAdjust={fitted.item.id.startsWith('bar-') ? onAdjust : undefined}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
