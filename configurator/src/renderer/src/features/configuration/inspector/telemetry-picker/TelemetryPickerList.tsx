import { type TelemetryCatalogEntry } from '@shared/telemetry-catalog'
import { telemetryTitle } from '@shared/telemetry-text'
import { t } from '@shared/ui-text'
import { type CatalogGroup, optionId, unitSymbol } from './telemetry-search'

export function TelemetryPickerList({
  id,
  groups,
  value,
  active,
  onActive,
  onPick
}: {
  id: string
  groups: readonly CatalogGroup[]
  value: string
  active: string | undefined
  onActive: (name: string) => void
  onPick: (name: string) => void
}): React.JSX.Element {
  if (groups.length === 0) {
    return (
      <p role="status" className="px-3 py-6 text-center text-xs text-muted-foreground">
        {t('inspector.telemetryBindingField.nothingFound')}
      </p>
    )
  }
  return (
    <div id={id} role="listbox" aria-label={t('inspector.telemetryBindingField.values')} className="min-h-0 flex-1 overflow-y-auto">
      {groups.map((group) => (
        <div key={group.key} role="group" aria-label={group.label}>
          <div className="sticky top-0 z-10 bg-popover px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            {group.label}
          </div>
          {group.entries.map((entry) => (
            <Option
              key={entry.name}
              id={optionId(id, entry.name)}
              entry={entry}
              selected={entry.name === value}
              active={entry.name === active}
              onActive={onActive}
              onPick={onPick}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

function Option({
  id,
  entry,
  selected,
  active,
  onActive,
  onPick
}: {
  id: string
  entry: TelemetryCatalogEntry
  selected: boolean
  active: boolean
  onActive: (name: string) => void
  onPick: (name: string) => void
}): React.JSX.Element {
  const title = telemetryTitle(entry)
  return (
    <div
      id={id}
      role="option"
      aria-selected={selected}
      className={`flex h-7 cursor-pointer items-center gap-2 px-3 text-xs text-foreground ${active ? 'bg-muted' : ''} ${selected ? 'font-medium' : ''}`}
      onPointerEnter={() => onActive(entry.name)}
      onClick={() => onPick(entry.name)}
    >
      <span className="min-w-0 flex-1 truncate" title={title}>{title}</span>
      <span className="flex-none text-[10px] text-muted-foreground">
        {[unitSymbol(entry), entry.games ? t('inspector.telemetryBindingField.gameCount', { count: entry.games.length }) : undefined]
          .filter((part) => part !== undefined)
          .join(' · ')}
      </span>
    </div>
  )
}
