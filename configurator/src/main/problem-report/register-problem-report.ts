import { ipcMain } from 'electron'

import {
  PROBLEM_REPORT_CAPTURE_CHANNEL,
  PROBLEM_REPORT_PREPARE_CHANNEL,
  PROBLEM_REPORT_SEND_CHANNEL,
  isProblemReportRequest,
  type ProblemReportCapture,
  type ProblemReportPrepared,
  type ProblemReportRequest,
  type ProblemReportSendResult
} from '../../shared/problem-report'
import type { DeviceService } from '../device/device-service'
import { watchWindowErrors } from './recent-errors'
import { reportBody, type ReportBody } from './report-body'
import { reportEndpoint, sendReport } from './report-sender'
import { previewBody, reportText } from './report-text'
import { captureWindow, type WindowPicture } from './window-picture'

export function registerProblemReport(deviceService: DeviceService): void {
  watchWindowErrors()
  const pictures = new Map<number, WindowPicture>()
  const bodyFor = (senderId: number, request: ProblemReportRequest): ReportBody =>
    reportBody(request, deviceService.getState(), pictures.get(senderId)?.jpeg)

  ipcMain.handle(PROBLEM_REPORT_CAPTURE_CHANNEL, async (event): Promise<ProblemReportCapture> => {
    pictures.delete(event.sender.id)
    const sends = reportEndpoint() !== undefined
    const picture = await captureWindow(event.sender).catch(() => undefined)
    if (!picture) return { sends }
    pictures.set(event.sender.id, picture)
    return { sends, preview: picture.preview }
  })

  ipcMain.handle(
    PROBLEM_REPORT_PREPARE_CHANNEL,
    (event, request: unknown): ProblemReportPrepared | undefined => {
      if (!isProblemReportRequest(request)) return undefined
      const body = bodyFor(event.sender.id, request)
      const preview = pictures.get(event.sender.id)?.preview
      return {
        body: previewBody(body),
        text: reportText(body),
        sends: reportEndpoint() !== undefined,
        ...(body.picture !== null && preview ? { picturePreview: preview } : {})
      }
    }
  )

  ipcMain.handle(
    PROBLEM_REPORT_SEND_CHANNEL,
    async (event, request: unknown): Promise<ProblemReportSendResult> => {
      if (!isProblemReportRequest(request)) return { ok: false, failure: 'failed' }
      const result = await sendReport(JSON.stringify(bodyFor(event.sender.id, request)))
      if (result.ok) pictures.delete(event.sender.id)
      return result
    }
  )
}
