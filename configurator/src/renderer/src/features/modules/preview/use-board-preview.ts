import { useEffect } from 'react'

import { documentsDiffering } from '@shared/configuration-documents'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { formatConfiguration } from '@/features/device/draft/draft-text'
import { recordRunningConfiguration } from '@/features/device/save/use-live-apply'
import { previewConfiguration } from './board-preview'
import { useModulesStore } from '../modules-store'

const APPLY_DELAY_MS = 250

export function useBoardPreview(enabled: boolean): void {
  const draft = useDraftStore((state) => state.draft)
  const running = useDraftStore((state) => state.runningConfiguration)
  const preview = useModulesStore((state) => state.preview)
  const reportPreviewError = useModulesStore((state) => state.reportPreviewError)

  useEffect(() => useModulesStore.setState({ previewReachesBoard: enabled }), [enabled])

  useEffect(() => {
    if (!enabled || !draft || preview.length === 0) return undefined
    const configuration = previewConfiguration(draft, preview)
    if (!configuration || !documentsDiffering(configuration, running).includes('modules')) {
      return undefined
    }
    let cancelled = false
    const timer = window.setTimeout(() => {
      void (async () => {
        const result = await window.pitrig.applyDeviceConfiguration({
          json: formatConfiguration(configuration),
          documents: ['modules']
        })
        recordRunningConfiguration(result.ok && running ? configuration : undefined, ['modules'])
        if (cancelled) return
        reportPreviewError(result.ok ? undefined : result.error.message)
      })()
    }, APPLY_DELAY_MS)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [draft, enabled, preview, reportPreviewError, running])
}
