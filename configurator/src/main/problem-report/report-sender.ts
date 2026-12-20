import { app, net } from 'electron'

import type { ProblemReportSendResult } from '../../shared/problem-report'
import { officialBuild } from './report-body'

const DEFAULT_ENDPOINT = 'https://www.pitrig.com/api/report'
const SEND_TIMEOUT_MS = 30_000
const CODE = /^R-[23456789A-HJ-NP-Z]{5}$/

export function reportEndpoint(): string | undefined {
  const override = process.env.PITRIG_REPORT_URL
  if (override !== undefined) return override
  return officialBuild() ? DEFAULT_ENDPOINT : undefined
}

export async function sendReport(body: string): Promise<ProblemReportSendResult> {
  const endpoint = reportEndpoint()
  if (!endpoint) return { ok: false, failure: 'not_official' }
  try {
    const response = await net.fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': `Pitrig-Configurator/${app.getVersion()}`
      },
      body,
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS)
    })
    if (response.status === 201) {
      const answer = (await response.json()) as { code?: unknown }
      if (typeof answer.code === 'string' && CODE.test(answer.code)) {
        return { ok: true, code: answer.code }
      }
      return { ok: false, failure: 'failed' }
    }
    if (response.status === 429) return { ok: false, failure: 'rate_limited' }
    if (response.status === 413) return { ok: false, failure: 'too_large' }
    return { ok: false, failure: 'failed' }
  } catch {
    return { ok: false, failure: 'failed' }
  }
}
