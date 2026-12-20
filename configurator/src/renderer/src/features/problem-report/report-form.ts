import {
  PROBLEM_REPORT_REASONS,
  type ProblemReportFailure,
  type ProblemReportIncludes,
  type ProblemReportReason,
  type ProblemReportRequest
} from '@shared/problem-report'
import type { DeviceConfiguration } from '@shared/device'
import { t } from '@shared/ui-text'
import type { SelectOption } from '@/components/ui/select'
import type { UiStringKey } from '@shared/ui-string-keys'

export interface ReportForm {
  reason: ProblemReportReason
  game: string
  description: string
  steps: string
  contact: string
  include: ProblemReportIncludes
}

const REASON_KEYS: Record<ProblemReportReason, UiStringKey> = {
  connection: 'report.reasons.connection',
  dashboard: 'report.reasons.dashboard',
  game_data: 'report.reasons.gameData',
  update: 'report.reasons.update',
  configurator: 'report.reasons.configurator',
  plugin: 'report.reasons.plugin',
  modules: 'report.reasons.modules',
  idea: 'report.reasons.idea',
  other: 'report.reasons.other'
}

const FAILURE_KEYS: Record<ProblemReportFailure, UiStringKey> = {
  not_official: 'report.notOfficial',
  rate_limited: 'report.rateLimited',
  too_large: 'report.tooLarge',
  failed: 'report.failed'
}

export function reasonOptions(): SelectOption<ProblemReportReason>[] {
  return PROBLEM_REPORT_REASONS.map((reason) => ({ value: reason, label: t(REASON_KEYS[reason]) }))
}

export function failureMessage(failure: ProblemReportFailure): string {
  return t(FAILURE_KEYS[failure])
}

export function initialForm(game: string, boardConnected: boolean): ReportForm {
  return {
    reason: 'other',
    game,
    description: '',
    steps: '',
    contact: '',
    include: { app: true, board: boardConnected, configuration: true, errors: true, picture: false }
  }
}

export function reportRequest(
  form: ReportForm,
  draft: DeviceConfiguration | undefined
): ProblemReportRequest {
  const include = { ...form.include, configuration: form.include.configuration && draft !== undefined }
  return {
    reason: form.reason,
    game: form.game,
    description: form.description,
    steps: form.steps,
    contact: form.contact,
    include,
    ...(include.configuration && draft ? { configuration: JSON.stringify(draft) } : {})
  }
}
