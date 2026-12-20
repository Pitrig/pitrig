import { useMemo } from 'react'

import { useDraftStore } from './draft-store'
import { useDraftState } from './draft-state'

interface DraftProblem {
  message: string
  widgetId?: string
}

export function useDraftProblem(): DraftProblem | undefined {
  const hasLocalDraft = useDraftStore((state) => state.hasLocalDraft)
  const { parsed } = useDraftState()
  return useMemo(() => {
    if (!hasLocalDraft || parsed.ok) return undefined
    return parsed.widgetId === undefined
      ? { message: parsed.error }
      : { message: parsed.error, widgetId: parsed.widgetId }
  }, [hasLocalDraft, parsed])
}
