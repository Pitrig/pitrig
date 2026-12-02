import { type TelemetryCatalogEntry } from '@shared/telemetry-catalog'
import { t } from '@shared/ui-text'
import { GameMarks } from '@/features/telemetry/GameMarks'
import { type CatalogGroup, humanLabel, optionId } from './telemetry-search'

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
        <div key={group.label} role="group" aria-label={group.label}>
          <div className="sticky top-0 z-10 bg-popover px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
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
  return (
    <div
      id={id}
      role="option"
      aria-selected={selected}
      className={`min-h-6 cursor-pointer px-2 py-1 text-xs ${active ? 'bg-muted' : ''} ${selected ? 'font-medium' : ''}`}
      onPointerEnter={() => onActive(entry.name)}
      onClick={() => onPick(entry.name)}
    >
      <span className="flex items-center gap-1 text-foreground">
        <span className="truncate">{humanLabel(entry)}</span>
        <GameMarks entry={entry} />
      </span>
      <span className="block truncate text-[10px] text-muted-foreground">
        {entry.name}
        {entry.unit !== 'source' && entry.unit !== 'boolean' ? ` · ${entry.unit.replace(/_/g, ' ')}` : ''}
      </span>
    </div>
  )
}
