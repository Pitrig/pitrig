export const PROBLEM_REPORT_CAPTURE_CHANNEL = 'problem-report:capture' as const
export const PROBLEM_REPORT_PREPARE_CHANNEL = 'problem-report:prepare' as const
export const PROBLEM_REPORT_SEND_CHANNEL = 'problem-report:send' as const

export const PROBLEM_REPORT_REASONS = [
  'connection',
  'dashboard',
  'game_data',
  'update',
  'configurator',
  'plugin',
  'modules',
  'idea',
  'other'
] as const

export type ProblemReportReason = (typeof PROBLEM_REPORT_REASONS)[number]

export const MAXIMUM_REPORT_DESCRIPTION = 5000
export const MAXIMUM_REPORT_STEPS = 5000
export const MAXIMUM_REPORT_CONTACT = 254
export const NOT_ABOUT_A_GAME = ''
export const ANOTHER_GAME = 'other'

export interface ProblemReportIncludes {
  app: boolean
  board: boolean
  configuration: boolean
  errors: boolean
  picture: boolean
}

export interface ProblemReportRequest {
  reason: ProblemReportReason
  game: string
  description: string
  steps: string
  contact: string
  include: ProblemReportIncludes
  configuration?: string
}

export interface ProblemReportCapture {
  sends: boolean
  preview?: string
}

export interface ProblemReportPrepared {
  body: string
  text: string
  sends: boolean
  picturePreview?: string
}

export type ProblemReportFailure = 'not_official' | 'rate_limited' | 'too_large' | 'failed'

export type ProblemReportSendResult =
  | { ok: true; code: string }
  | { ok: false; failure: ProblemReportFailure }

export interface ProblemReportApi {
  capture: () => Promise<ProblemReportCapture>
  prepare: (request: ProblemReportRequest) => Promise<ProblemReportPrepared | undefined>
  send: (request: ProblemReportRequest) => Promise<ProblemReportSendResult>
}

export function isProblemReportRequest(value: unknown): value is ProblemReportRequest {
  const request = value as Partial<ProblemReportRequest> | null
  if (!request || typeof request !== 'object') return false
  const include = request.include as Partial<ProblemReportIncludes> | undefined
  return (
    PROBLEM_REPORT_REASONS.includes(request.reason as ProblemReportReason) &&
    typeof request.game === 'string' &&
    typeof request.description === 'string' &&
    typeof request.steps === 'string' &&
    typeof request.contact === 'string' &&
    (request.configuration === undefined || typeof request.configuration === 'string') &&
    typeof include === 'object' &&
    include !== null &&
    (['app', 'board', 'configuration', 'errors', 'picture'] as const).every(
      (key) => typeof include[key] === 'boolean'
    )
  )
}
