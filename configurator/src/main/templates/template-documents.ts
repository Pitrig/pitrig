import { allWidgetsOf, descendantsOf, screensOf } from '../../shared/configuration-access'
import { PITRIG_BOARD_IDS, type PitrigBoardId } from '../../shared/device'
import {
  carriedWidget,
  parseDeviceConfigurationValue,
  widgetCarrier
} from '../device/protocol/configuration-json'
import {
  MAXIMUM_TEMPLATE_DESCRIPTION,
  MAXIMUM_TEMPLATE_NAME,
  MAXIMUM_USER_TEMPLATES,
  TEMPLATE_FORMAT,
  TEMPLATE_FORMAT_VERSION,
  WIDGET_TEMPLATE_FORMAT,
  type DashboardTemplateDocument,
  type DashboardTemplateSummary,
  type TemplateDocument,
  type TemplateError,
  type TemplateKind,
  type TemplateOrigin,
  type TemplateResult,
  type TemplateSummary,
  type WidgetTemplateDocument,
  type WidgetTemplateSummary
} from '../../shared/templates'
import { t } from '@shared/ui-text'

const LEGACY_FORMATS: Readonly<Record<string, string>> = {
  [TEMPLATE_FORMAT]: 'simcore-dashboard-template',
  [WIDGET_TEMPLATE_FORMAT]: 'simcore-widget-template'
}

export function parseTemplateDocument(value: unknown): DashboardTemplateDocument {
  const record = envelopeOf(
    value,
    TEMPLATE_FORMAT,
    t('templates.templateDocuments.aPitrigDashboardTemplate')
  )
  if (typeof record.configuration !== 'object' || record.configuration === null) {
    throw new Error(t('templates.templateDocuments.theTemplateCarriesNoConfiguration'))
  }
  return {
    format: TEMPLATE_FORMAT,
    format_version: record.format_version as number,
    name: (record.name as string).trim(),
    ...(record.description ? { description: record.description as string } : {}),
    configuration: parseDeviceConfigurationValue(record.configuration, 'stored')
  }
}

function envelopeOf(
  value: unknown,
  format: string,
  described: string
): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(t('templates.templateDocuments.aTemplateFileHoldsA'))
  }
  const record = value as Record<string, unknown>
  if (record.format !== format && record.format !== LEGACY_FORMATS[format]) {
    throw new Error(t('templates.templateDocuments.thisFileIsNotDescribed', { described: described }))
  }
  const version = record.format_version
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new Error(t('templates.templateDocuments.theTemplateDeclaresNoFormat'))
  }
  if (version > TEMPLATE_FORMAT_VERSION) {
    throw new Error(t('templates.templateDocuments.theTemplateWasWrittenBy', { version: version }))
  }
  const name = record.name
  if (typeof name !== 'string' || name.trim().length === 0 || name.length > MAXIMUM_TEMPLATE_NAME) {
    throw new Error(t('templates.templateDocuments.aTemplateNameIs1', { mAXIMUM_TEMPLATE_NAME: MAXIMUM_TEMPLATE_NAME }))
  }
  const description = record.description
  if (
    description !== undefined &&
    (typeof description !== 'string' || description.length > MAXIMUM_TEMPLATE_DESCRIPTION)
  ) {
    throw new Error(t('templates.templateDocuments.aTemplateDescriptionIsAt', { mAXIMUM_TEMPLATE_DESCRIPTION: MAXIMUM_TEMPLATE_DESCRIPTION }))
  }
  return record
}

export function dashboardSummary(
  id: string,
  origin: TemplateOrigin,
  document: DashboardTemplateDocument
): DashboardTemplateSummary {
  return {
    kind: 'dashboard',
    id,
    name: document.name,
    ...(document.description ? { description: document.description } : {}),
    board: document.configuration.board,
    origin,
    screenCount: screensOf(document.configuration).length,
    widgetCount: allWidgetsOf(document.configuration).length,
    ...(document.parts ? { parts: document.parts } : {})
  }
}

export function parseWidgetTemplateDocument(value: unknown): WidgetTemplateDocument {
  const record = envelopeOf(
    value,
    WIDGET_TEMPLATE_FORMAT,
    t('templates.templateDocuments.aPitrigWidgetTemplate')
  )
  const board = record.board
  if (typeof board !== 'string' || !PITRIG_BOARD_IDS.includes(board as PitrigBoardId)) {
    throw new Error(t('templates.templateDocuments.theWidgetTemplateNamesNo'))
  }
  if (typeof record.widget !== 'object' || record.widget === null) {
    throw new Error(t('templates.templateDocuments.theTemplateCarriesNoWidget'))
  }
  const carrier = widgetCarrier(record.widget, board as PitrigBoardId, record.own_fields)
  return {
    format: WIDGET_TEMPLATE_FORMAT,
    format_version: record.format_version as number,
    name: (record.name as string).trim(),
    ...(record.description ? { description: record.description as string } : {}),
    board: carrier.board,
    widget: carriedWidget(carrier),
    ...(carrier.own_fields ? { own_fields: carrier.own_fields } : {})
  }
}

function widgetSummary(id: string, document: TemplateDocument): WidgetTemplateSummary {
  if (document.format !== WIDGET_TEMPLATE_FORMAT) {
    throw new Error(t('templates.templateDocuments.thatTemplateIsNotA'))
  }
  const placement = document.widget.placement
  return {
    kind: 'widget',
    id,
    name: document.name,
    ...(document.description ? { description: document.description } : {}),
    board: document.board,
    origin: 'user',
    width: placement?.width ?? 0,
    height: placement?.height ?? 0,
    widgetCount: descendantsOf(document.widget).length,
    widget: document.widget,
    ...(document.own_fields ? { own_fields: document.own_fields } : {})
  }
}

export function templateSummary(id: string, document: TemplateDocument): TemplateSummary {
  return document.format === TEMPLATE_FORMAT
    ? dashboardSummary(id, 'user', document)
    : widgetSummary(id, document)
}

export function limitReached(kind: TemplateKind): TemplateResult<never> {
  return failure(
    'limit_reached',
    kind === 'dashboard'
      ? t('templates.templateService.dashboardLimit', { count: MAXIMUM_USER_TEMPLATES })
      : t('templates.templateService.widgetLimit', { count: MAXIMUM_USER_TEMPLATES })
  )
}

export function notFound(id: string): TemplateResult<never> {
  return failure('not_found', t('templates.templateService.noTemplateNamedId', { id }))
}

export function savedFailure(id: string, error: unknown): TemplateResult<never> {
  if (isMissing(error)) return notFound(id)
  return failure(
    'invalid_template',
    messageOf(error, t('templates.templateService.theTemplateIsUnreadable'))
  )
}

export function isMissing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT'
}

export function messageOf(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

export function failure(code: TemplateError['code'], message: string): TemplateResult<never> {
  return { ok: false, error: { code, message } }
}
