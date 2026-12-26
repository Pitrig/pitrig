import { Search } from 'lucide-react'
import { GameMarks } from '@/features/telemetry/GameMarks'
import { useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { EmptyState, PageSection } from '@/app/workspace/PageShell'
import {
  readLiveValue,
  telemetryIsLive,
  useSlowRevision
} from '@/features/telemetry/live-telemetry'
import { useCatalogInterest } from '@/features/telemetry/telemetry-interest'
import { telemetryDescription } from '@shared/telemetry-text'
import { rawText } from '@shared/telemetry-value'
import { searchTelemetryReference } from './telemetry-reference'
import { t } from '@shared/ui-text'

export function CatalogSection(): React.JSX.Element {
  const [query, setQuery] = useState('')
  const entries = useMemo(() => searchTelemetryReference(query), [query])
  useSlowRevision()
  useCatalogInterest()
  const live = telemetryIsLive()

  return (
    <PageSection
      title={t('protocol.catalogSection.telemetryCatalog')}
      description={t('protocol.catalogSection.lengthOfLength2FieldsA', { length: entries.length, length2: searchTelemetryReference('').length })}
      actions={
        <>
          {live ? <Badge variant="outline">{t('protocol.catalogSection.live')}</Badge> : null}
          <label className="flex h-8 items-center gap-1.5 rounded-md border bg-background px-2">
          <Search aria-hidden="true" className="size-3.5 text-muted-foreground" />
          <input
            aria-label={t('protocol.catalogSection.searchTelemetryFields')}
            className="w-44 bg-transparent text-xs outline-none"
            placeholder={t('protocol.catalogSection.fuelRpmLap')}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          </label>
        </>
      }
      className="px-0 pb-0"
    >
      {entries.length === 0 ? (
        <div className="px-4 pb-4">
          <EmptyState title={t('protocol.catalogSection.noFieldMatches')}>
            {t('protocol.catalogSection.tryAShorterWordThe')}</EmptyState>
        </div>
      ) : (
        <div className="max-h-96 overflow-auto border-t">
          <table className="w-full border-collapse text-left">
            <thead className="sticky top-0 bg-card text-[11px] text-muted-foreground">
              <tr>
                <th className="px-4 py-1.5 font-medium">{t('protocol.catalogSection.field')}</th>
                <th className="w-24 px-2 py-1.5 font-medium">{t('protocol.catalogSection.value')}</th>
                <th className="px-2 py-1.5 font-medium">{t('protocol.catalogSection.games')}</th>
                <th className="w-1/2 px-4 py-1.5 font-medium">{t('protocol.catalogSection.description')}</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.name} className="border-t align-top">
                  <td className="px-4 py-2 font-mono text-[11px]">{entry.name}</td>
                  <td className="w-24 max-w-24 px-2 py-2 font-mono text-[11px] tabular-nums break-all whitespace-normal">
                    {rawText(readLiveValue(entry.name)) ?? '—'}
                  </td>
                  <td className="px-2 py-2">
                    {entry.games ? <GameMarks entry={entry} /> : (
                      <span className="text-[11px] text-muted-foreground">{t('protocol.catalogSection.anyGame')}</span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-xs leading-snug">{telemetryDescription(entry)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PageSection>
  )
}
