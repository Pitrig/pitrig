import { MessageSquareWarning } from 'lucide-react'
import { useState } from 'react'

import { ProblemReportDialog } from '@/features/problem-report/ProblemReportDialog'
import type { ProblemReportCapture } from '@shared/problem-report'
import { t } from '@shared/ui-text'

export function ReportProblemButton({ expanded }: { expanded: boolean }): React.JSX.Element {
  const [capturing, setCapturing] = useState(false)
  const [capture, setCapture] = useState<ProblemReportCapture>()

  const open = async (): Promise<void> => {
    setCapturing(true)
    try {
      setCapture(await window.pitrig.problemReport.capture())
    } catch {
      setCapture({ sends: false })
    } finally {
      setCapturing(false)
    }
  }

  return (
    <>
      <button
        type="button"
        aria-label={t('report.title')}
        title={t('report.title')}
        disabled={capturing}
        className="mt-1 flex h-9 flex-none items-center gap-2.5 rounded-md px-2.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
        onClick={() => void open()}
      >
        <MessageSquareWarning aria-hidden="true" className="size-4 flex-none" />
        {expanded ? <span className="truncate text-xs">{t('report.title')}</span> : null}
      </button>
      {capture ? <ProblemReportDialog capture={capture} onClose={() => setCapture(undefined)} /> : null}
    </>
  )
}
