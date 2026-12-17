import type { ProblemReportIncludes } from '@shared/problem-report'
import { t } from '@shared/ui-text'
import type { UiStringKey } from '@shared/ui-string-keys'

const OPTIONS: readonly { key: keyof ProblemReportIncludes; label: UiStringKey }[] = [
  { key: 'app', label: 'reportDialog.includeApp' },
  { key: 'board', label: 'report.includeBoard' },
  { key: 'configuration', label: 'reportDialog.includeConfiguration' },
  { key: 'errors', label: 'reportDialog.includeErrors' },
  { key: 'picture', label: 'reportDialog.includePicture' }
]

export function ReportIncludes({
  include,
  unavailable,
  disabled,
  onChange
}: {
  include: ProblemReportIncludes
  unavailable: Partial<Record<keyof ProblemReportIncludes, string>>
  disabled: boolean
  onChange: (include: ProblemReportIncludes) => void
}): React.JSX.Element {
  return (
    <fieldset className="space-y-1.5">
      <legend className="mb-1.5 text-muted-foreground">{t('report.include')}</legend>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
        {OPTIONS.map((option) => {
          const reason = unavailable[option.key]
          return (
            <label
              key={option.key}
              className={`flex items-center gap-2 ${reason === undefined ? '' : 'opacity-50'}`}
              title={reason || undefined}
            >
              <input
                type="checkbox"
                checked={include[option.key] && reason === undefined}
                disabled={disabled || reason !== undefined}
                onChange={(event) => onChange({ ...include, [option.key]: event.target.checked })}
              />
              {t(option.label)}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

export function SentPreview({
  body,
  picture
}: {
  body: string | undefined
  picture: string | undefined
}): React.JSX.Element {
  return (
    <div className="space-y-2 rounded-md border bg-muted/20 p-2">
      {picture ? (
        <img src={picture} alt={t('reportDialog.includePicture')} className="w-40 rounded border" />
      ) : null}
      <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-all font-mono text-[10.5px] text-muted-foreground">
        {body ?? ''}
      </pre>
    </div>
  )
}
