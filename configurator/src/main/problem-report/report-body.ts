import { app } from 'electron'
import { release } from 'node:os'

import type { DeviceState } from '../../shared/device'
import {
  MAXIMUM_REPORT_CONTACT,
  MAXIMUM_REPORT_DESCRIPTION,
  MAXIMUM_REPORT_STEPS,
  type ProblemReportRequest
} from '../../shared/problem-report'
import { STARTUP_UI_LANGUAGE } from '../ui-language/startup-language'
import { scrubHome, withoutHome } from './home-folder'
import { recentErrors } from './recent-errors'
import { reportConfiguration, type ReportConfiguration } from './report-configuration'

const MAXIMUM_GAME = 64
const MAXIMUM_DETAILS_BYTES = 65_536

export interface ReportBody {
  source: 'configurator'
  version: string
  os: string
  language: string
  reason: string
  game: string
  description: string
  steps: string
  contact: string
  details: Record<string, unknown>
  configuration: ReportConfiguration | null
  picture: string | null
}

export function operatingSystem(): string {
  return `${process.platform} ${release()}`.slice(0, 64)
}

export function officialBuild(): boolean {
  return app.isPackaged && __PITRIG_OFFICIAL_BUILD__
}

export function reportBody(
  request: ProblemReportRequest,
  device: DeviceState,
  picture: Buffer | undefined
): ReportBody {
  const details: Record<string, unknown> = {}
  if (request.include.app) details.app = appDetails()
  if (request.include.board) details.board = boardDetails(device)
  if (request.include.errors) details.errors = recentErrors()
  return {
    source: 'configurator',
    version: app.getVersion(),
    os: operatingSystem(),
    language: STARTUP_UI_LANGUAGE,
    reason: request.reason,
    game: request.game.slice(0, MAXIMUM_GAME),
    description: withoutHome(request.description.trim()).slice(0, MAXIMUM_REPORT_DESCRIPTION),
    steps: withoutHome(request.steps.trim()).slice(0, MAXIMUM_REPORT_STEPS),
    contact: request.contact.trim().slice(0, MAXIMUM_REPORT_CONTACT),
    details: fittingDetails(scrubHome(details)),
    configuration: request.include.configuration ? reportConfiguration(request.configuration) : null,
    picture: request.include.picture && picture ? picture.toString('base64') : null
  }
}

function fittingDetails(details: Record<string, unknown>): Record<string, unknown> {
  const errors = Array.isArray(details.errors) ? [...(details.errors as unknown[])] : undefined
  const fitted = { ...details }
  while (!fits(fitted) && errors?.length) {
    errors.shift()
    fitted.errors = [...errors]
  }
  if (fits(fitted) || !fitted.board || typeof fitted.board !== 'object') return fitted
  const board: Record<string, unknown> = { ...(fitted.board as Record<string, unknown>), images: null, fonts: null }
  return fits({ ...fitted, board }) ? { ...fitted, board } : { ...fitted, board: { status: board.status } }
}

function fits(details: Record<string, unknown>): boolean {
  return Buffer.byteLength(JSON.stringify(details)) <= MAXIMUM_DETAILS_BYTES
}

function appDetails(): Record<string, unknown> {
  return {
    name: app.getName(),
    version: app.getVersion(),
    official: officialBuild(),
    os: operatingSystem(),
    arch: process.arch,
    language: STARTUP_UI_LANGUAGE,
    runtime: {
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      node: process.versions.node
    }
  }
}

function boardDetails(device: DeviceState): Record<string, unknown> | null {
  const { connection, session } = device
  if (!connection && !session) return device.error ? { status: device.status, error: device.error } : null
  return {
    status: device.status,
    ...(connection
      ? {
          port: connection.path,
          displayName: connection.displayName,
          vendorId: connection.vendorId ?? null,
          productId: connection.productId ?? null,
          usb: connection.usb ?? null,
          baud: connection.baudRate
        }
      : {}),
    ...(device.error ? { error: device.error } : {}),
    info: session ? { ...session.info, chipId: undefined } : null,
    firmware: session?.firmware ?? null,
    fonts: session?.fontAssets ?? null,
    images: session?.imageAssets ?? null,
    panel: session?.displayPanel ?? null,
    rotation: session?.displayRotation ?? null,
    newerDocuments: session?.newerDocuments ?? []
  }
}
