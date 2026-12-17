import { Select } from '@/components/ui/select'
import {
  MAXIMUM_REPORT_CONTACT,
  MAXIMUM_REPORT_DESCRIPTION,
  MAXIMUM_REPORT_STEPS
} from '@shared/problem-report'
import { t } from '@shared/ui-text'
import { gameOptions } from './report-game'
import { reasonOptions, type ReportForm } from './report-form'

const FIELD = 'w-full rounded-md border bg-background px-2 py-1.5 text-xs text-foreground disabled:opacity-60'
const LABEL = 'block space-y-1 text-muted-foreground'

export function ReportFields({
  form,
  disabled,
  onChange
}: {
  form: ReportForm
  disabled: boolean
  onChange: (change: Partial<ReportForm>) => void
}): React.JSX.Element {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <label className={LABEL}>
          <span>{t('report.reason')}</span>
          <Select
            className="w-full"
            aria-label={t('report.reason')}
            value={form.reason}
            options={reasonOptions()}
            disabled={disabled}
            onChange={(reason) => onChange({ reason })}
          />
        </label>
        <label className={LABEL}>
          <span>{t('report.game')}</span>
          <Select
            className="w-full"
            aria-label={t('report.game')}
            value={form.game}
            options={gameOptions()}
            disabled={disabled}
            onChange={(game) => onChange({ game })}
          />
        </label>
      </div>
      <label className={LABEL}>
        <span>{t('report.description')}</span>
        <textarea
          data-autofocus
          rows={5}
          className={FIELD}
          placeholder={t('report.descriptionHint')}
          maxLength={MAXIMUM_REPORT_DESCRIPTION}
          disabled={disabled}
          value={form.description}
          onChange={(event) => onChange({ description: event.target.value })}
        />
      </label>
      <label className={LABEL}>
        <span>{t('report.steps')}</span>
        <textarea
          rows={3}
          className={FIELD}
          placeholder={t('report.stepsHint')}
          maxLength={MAXIMUM_REPORT_STEPS}
          disabled={disabled}
          value={form.steps}
          onChange={(event) => onChange({ steps: event.target.value })}
        />
      </label>
      <label className={LABEL}>
        <span>{t('report.contact')}</span>
        <input
          className={`${FIELD} h-8`}
          placeholder={t('report.contactHint')}
          maxLength={MAXIMUM_REPORT_CONTACT}
          disabled={disabled}
          value={form.contact}
          onChange={(event) => onChange({ contact: event.target.value })}
        />
      </label>
    </div>
  )
}
