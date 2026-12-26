import { TELEMETRY_GAMES, type TelemetryGame } from '@shared/telemetry-catalog'
import { OWN_FIELD_CATEGORY } from '@shared/telemetry-fields'
import { t } from '@shared/ui-text'
import { cn } from '@/lib/utils'
import { CATALOG_CATEGORIES, type CatalogFilter } from './telemetry-search'

const GAMES = Object.keys(TELEMETRY_GAMES) as TelemetryGame[]

const OWN_CATEGORY = {
  id: OWN_FIELD_CATEGORY,
  label: t('ownFields.category'),
  title: t('ownFields.category')
}

export function TelemetryPickerFilters({
  filter,
  hasOwn,
  onChange
}: {
  filter: CatalogFilter
  hasOwn: boolean
  onChange: (filter: CatalogFilter) => void
}): React.JSX.Element {
  return (
    <div className="flex-none space-y-1.5 border-b px-2 pb-2">
      <div role="group" aria-label={t('inspector.telemetryBindingField.group')} className="flex flex-wrap gap-1">
        <Chip
          label={t('inspector.telemetryBindingField.allGroups')}
          on={filter.category === undefined}
          onClick={() => onChange({ ...filter, category: undefined })}
        />
        {[...(hasOwn ? [OWN_CATEGORY] : []), ...CATALOG_CATEGORIES].map(({ id, label, title }) => (
          <Chip
            key={id}
            label={label}
            title={title}
            on={filter.category === id}
            onClick={() => onChange({ ...filter, category: id })}
          />
        ))}
      </div>
      <div role="group" aria-label={t('inspector.telemetryBindingField.game')} className="flex flex-wrap items-center gap-1">
        <span className="mr-1 text-[10px] text-muted-foreground">{t('inspector.telemetryBindingField.game')}</span>
        <Chip
          label={t('inspector.telemetryBindingField.anyGame')}
          on={filter.game === undefined}
          onClick={() => onChange({ ...filter, game: undefined })}
        />
        {GAMES.map((game) => (
          <Chip
            key={game}
            label={TELEMETRY_GAMES[game]}
            on={filter.game === game}
            onClick={() => onChange({ ...filter, game })}
          />
        ))}
      </div>
    </div>
  )
}

function Chip({
  label,
  title,
  on,
  onClick
}: {
  label: string
  title?: string
  on: boolean
  onClick: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      title={title}
      aria-pressed={on}
      className={cn(
        'h-5 rounded border px-1.5 text-[10px]',
        on ? 'border-foreground bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'
      )}
      onClick={onClick}
    >
      {label}
    </button>
  )
}
