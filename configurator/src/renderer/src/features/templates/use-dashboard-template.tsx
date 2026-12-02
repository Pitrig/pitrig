import { useState } from 'react'

import type { DashboardTemplateSummary } from '@shared/templates'
import type { PartChoice } from '@shared/template-parts'
import { applyDashboardTemplate } from './apply-dashboard-template'
import { PartsDialog } from './PartsDialog'
import { VariantDialog } from './VariantDialog'

export function useDashboardTemplate(onBusy?: (busy: boolean) => void): {
  busy: boolean
  begin: (summary: DashboardTemplateSummary) => void
  dialogs: React.JSX.Element
} {
  const [busy, setBusyState] = useState(false)
  const [choosing, setChoosing] = useState<DashboardTemplateSummary>()
  const [arranging, setArranging] = useState<DashboardTemplateSummary>()

  const apply = async (summary: DashboardTemplateSummary, choice?: PartChoice): Promise<void> => {
    setBusyState(true)
    onBusy?.(true)
    try {
      await applyDashboardTemplate(summary, choice)
    } finally {
      setBusyState(false)
      onBusy?.(false)
    }
  }

  const begin = (summary: DashboardTemplateSummary): void => {
    if (summary.variants) setChoosing(summary)
    else if (summary.parts) setArranging(summary)
    else void apply(summary)
  }

  const dialogs = (
    <>
      {choosing ? (
        <VariantDialog
          summary={choosing}
          onClose={() => setChoosing(undefined)}
          onPick={(variant) => {
            setChoosing(undefined)
            if (variant.parts) setArranging(variant)
            else void apply(variant)
          }}
        />
      ) : null}
      {arranging?.parts ? (
        <PartsDialog
          name={arranging.name}
          parts={arranging.parts}
          onClose={() => setArranging(undefined)}
          onPick={(choice) => {
            const summary = arranging
            setArranging(undefined)
            void apply(summary, choice)
          }}
        />
      ) : null}
    </>
  )

  return { busy, begin, dialogs }
}
