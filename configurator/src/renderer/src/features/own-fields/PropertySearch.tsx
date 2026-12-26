import { useEffect, useId, useState } from 'react'

import type { FoundProperties, FoundProperty } from '@shared/telemetry-bridge'
import { t } from '@shared/ui-text'
import { cn } from '@/lib/utils'
import { stopFinding, useOwnAnswers, usePluginSide } from './own-answers'
import { lastPartOf } from './own-field-text'
import { findProperties, queryOf } from './own-watch'

const SEARCH_DELAY_MS = 150

function useFoundProperties(query: string): FoundProperties | undefined {
  const found = useOwnAnswers((state) => state.found)
  const isAnswering = usePluginSide() === 'ready'
  useEffect(() => {
    const timer = setTimeout(() => findProperties(query), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [query])
  useEffect(() => stopFinding, [])
  return isAnswering && query !== '' ? found : undefined
}

export function PropertySearch({
  value,
  onType,
  onPick
}: {
  value: string
  onType: (text: string) => void
  onPick: (property: FoundProperty) => void
}): React.JSX.Element {
  const listId = useId()
  const query = queryOf(value)
  const found = useFoundProperties(query)
  const [active, setActive] = useState(0)
  const rows = found?.rows ?? []
  const at = Math.min(active, rows.length - 1)
  const step = (delta: number): void => {
    const next = Math.min(Math.max(at + delta, 0), rows.length - 1)
    setActive(next)
    document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' })
  }

  return (
    <div className="space-y-1.5">
      <input
        data-autofocus
        type="search"
        role="combobox"
        aria-expanded={rows.length > 0}
        aria-controls={listId}
        aria-activedescendant={rows.length > 0 ? `${listId}-${at}` : undefined}
        aria-label={t('ownFields.dialog.property')}
        className="h-8 w-full rounded-md border bg-background px-2 font-mono text-xs text-foreground"
        placeholder={t('ownFields.dialog.find')}
        spellCheck={false}
        value={value}
        onChange={(event) => {
          setActive(0)
          onType(event.target.value)
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            step(event.key === 'ArrowDown' ? 1 : -1)
          } else if (event.key === 'Enter') {
            event.preventDefault()
            const picked = found?.query === query ? rows[at] : undefined
            if (picked) onPick(picked)
          }
        }}
      />
      {rows.length > 0 ? (
        <div id={listId} role="listbox" aria-label={t('ownFields.dialog.find')} className="max-h-56 overflow-y-auto rounded-md border">
          {rows.map((row, index) => (
            <FoundRow
              key={row.name}
              id={`${listId}-${index}`}
              row={row}
              active={index === at}
              selected={row.name === value.trim()}
              onActive={() => setActive(index)}
              onPick={() => onPick(row)}
            />
          ))}
        </div>
      ) : null}
      {found && found.total > rows.length && rows.length > 0 ? (
        <p className="text-muted-foreground">
          {t('ownFields.search.shown', { shown: rows.length, total: found.total })}
        </p>
      ) : null}
    </div>
  )
}

function FoundRow({
  id,
  row,
  active,
  selected,
  onActive,
  onPick
}: {
  id: string
  row: FoundProperty
  active: boolean
  selected: boolean
  onActive: () => void
  onPick: () => void
}): React.JSX.Element {
  return (
    <div
      id={id}
      role="option"
      aria-selected={selected}
      className={cn('flex cursor-pointer items-center gap-3 px-2 py-1', active && 'bg-muted')}
      onPointerMove={onActive}
      onClick={onPick}
    >
      <span className="min-w-0 flex-1">
        <span className={cn('block truncate text-foreground', selected && 'font-semibold')}>
          {lastPartOf(row.name)}
        </span>
        <span className="block truncate font-mono text-[10px] text-muted-foreground" title={row.name}>
          {row.name}
        </span>
      </span>
      <span className="max-w-40 flex-none truncate font-mono tabular-nums text-muted-foreground" title={row.value}>
        {row.value || '—'}
      </span>
    </div>
  )
}
