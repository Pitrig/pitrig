import type { TelemetryCatalogEntry } from '@shared/telemetry-catalog'
import { telemetryDescription, telemetryTitle } from '@shared/telemetry-text'
import { GameMarks } from '@/features/telemetry/GameMarks'

export function TelemetryPickerDetails({ entry }: { entry: TelemetryCatalogEntry }): React.JSX.Element {
  return (
    <div className="h-36 flex-none space-y-1 overflow-y-auto border-t px-3 py-2 text-[11px] leading-4 text-muted-foreground">
      <p className="text-xs font-medium text-foreground">{telemetryTitle(entry)}</p>
      <p className="font-mono text-[10px]">{entry.name}</p>
      <GameMarks entry={entry} />
      <p>{telemetryDescription(entry)}</p>
    </div>
  )
}
