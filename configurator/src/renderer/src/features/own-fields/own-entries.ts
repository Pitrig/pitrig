import { useMemo } from 'react'

import type { OwnField } from '@shared/configuration-schema'
import { ownEntries } from '@shared/own-fields'
import type { TelemetryCatalogEntry } from '@shared/telemetry-catalog'
import { useDraftStore } from '@/features/device/draft/draft-store'

export function useOwnFields(): readonly OwnField[] | undefined {
  return useDraftStore((state) => state.draft?.own_fields)
}

export function useOwnEntries(): readonly TelemetryCatalogEntry[] {
  const fields = useOwnFields()
  return useMemo(() => ownEntries(fields), [fields])
}
