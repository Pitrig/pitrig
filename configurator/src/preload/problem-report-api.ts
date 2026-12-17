import { ipcRenderer } from 'electron'

import {
  PROBLEM_REPORT_CAPTURE_CHANNEL,
  PROBLEM_REPORT_PREPARE_CHANNEL,
  PROBLEM_REPORT_SEND_CHANNEL,
  type ProblemReportApi
} from '../shared/problem-report'

export const problemReportApi: ProblemReportApi = {
  capture: () => ipcRenderer.invoke(PROBLEM_REPORT_CAPTURE_CHANNEL),
  prepare: (request) => ipcRenderer.invoke(PROBLEM_REPORT_PREPARE_CHANNEL, request),
  send: (request) => ipcRenderer.invoke(PROBLEM_REPORT_SEND_CHANNEL, request)
}
