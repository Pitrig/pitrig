import { dialog, type BrowserWindow, type OpenDialogOptions, type SaveDialogOptions } from 'electron'
import { basename, extname } from 'node:path'

import { documentOf } from '../../shared/configuration-documents'
import { CONFIGURATION_SCHEMA_VERSION } from '../../shared/configuration-schema'
import {
  DASHBOARD_FILE_EXTENSION,
  MAXIMUM_DASHBOARD_FILE_SIZE,
  emptyOpenReport,
  type DashboardFileError,
  type DashboardFileResult,
  type DashboardShareRequest,
  type DashboardShareSaveValue,
  type DashboardShareSummary,
  type OpenedDashboard
} from '../../shared/dashboard-files'
import { renameDocumentAssets } from '../../shared/document-assets'
import type { DeviceConfiguration } from '../../shared/device'
import {
  MAXIMUM_TEMPLATE_DESCRIPTION,
  MAXIMUM_TEMPLATE_FILE_SIZE,
  MAXIMUM_TEMPLATE_NAME
} from '../../shared/templates'
import {
  renameTemplateParts,
  templateAssetIds,
  templateAssetTiers,
  type AssetIds
} from '../../shared/template-assets'
import { templatePartsOf, type TemplateParts } from '../../shared/template-parts'
import { isOlder } from '../../shared/version-compare'
import { parseDeviceConfigurationJson, parseDeviceConfigurationValue } from '../device/protocol/configuration-json'
import { parseTemplateDocument } from '../templates/template-documents'
import { writeFileAtomic } from '../write-file-atomic'
import { importFonts, importImages, type AssetLibraries } from './dashboard-asset-import'
import { DashboardFileFormatError, carriedAssetIds, isContainer } from './dashboard-file-container'
import { gatherShare, summarizeShare } from './dashboard-file-export'
import {
  decodeDashboardFile,
  encodeDashboardFile,
  templateOf,
  wrongTemplate,
  type DashboardFileContent,
  type DashboardFileTemplate
} from './dashboard-file-format'
import { t } from '@shared/ui-text'

export interface DashboardFileDraft {
  name: string
  description?: string
  configuration: DeviceConfiguration
  template?: DashboardFileTemplate
  settings?: unknown
}

export interface AbsentAssets {
  missingImages: string[]
  missingFonts: string[]
  leftOut: string[]
}

export interface EncodedDashboardFile extends AbsentAssets {
  bytes: Buffer
}

export const NOTHING_ABSENT: AbsentAssets = { missingImages: [], missingFonts: [], leftOut: [] }

export class DashboardFileService {
  constructor(
    private readonly libraries: AssetLibraries,
    private readonly fontsChanged: () => void,
    private readonly appVersion: () => string
  ) {}

  async inspect(json: string): Promise<DashboardFileResult<DashboardShareSummary>> {
    const dashboard = this.dashboardOf(json)
    if (!dashboard.ok) return dashboard
    return { ok: true, value: await summarizeShare(dashboard.value, this.libraries) }
  }

  async save(
    request: DashboardShareRequest,
    owner?: BrowserWindow
  ): Promise<DashboardFileResult<DashboardShareSaveValue>> {
    const name = request.name.trim()
    const description = request.description?.trim()
    if (name.length === 0 || name.length > MAXIMUM_TEMPLATE_NAME) {
      return failure('invalid_request', t('share.errors.name', { maximum: MAXIMUM_TEMPLATE_NAME }))
    }
    if (description && description.length > MAXIMUM_TEMPLATE_DESCRIPTION) {
      return failure('invalid_request', t('share.errors.description', { maximum: MAXIMUM_TEMPLATE_DESCRIPTION }))
    }
    const dashboard = this.dashboardOf(request.json)
    if (!dashboard.ok) return dashboard

    const path = await this.chooseSavePath(name, t('share.dialog.saveTitle'), owner)
    if (!path) return { ok: true, value: { saved: false } }
    try {
      const encoded = await this.encode({
        name,
        ...(description ? { description } : {}),
        configuration: dashboard.value
      })
      await writeFileAtomic(path, encoded.bytes)
      return {
        ok: true,
        value: {
          saved: true,
          fileName: basename(path),
          bytes: encoded.bytes.byteLength,
          missingImages: encoded.missingImages,
          missingFonts: encoded.missingFonts
        }
      }
    } catch (error) {
      return failure('write_failed', error instanceof Error ? error.message : t('share.errors.notSaved'))
    }
  }

  async encode(draft: DashboardFileDraft): Promise<EncodedDashboardFile> {
    const tiers = templateAssetTiers(draft.configuration, templatePartsOf(draft.settings))
    const { images, fonts, leftOut } = await gatherShare(tiers, this.libraries)
    const bytes = await encodeDashboardFile({
      name: draft.name,
      ...(draft.description ? { description: draft.description } : {}),
      createdWith: { app: this.appVersion(), schema: CONFIGURATION_SCHEMA_VERSION },
      ...(draft.template ? { template: draft.template } : {}),
      configuration: draft.configuration,
      ...(draft.settings !== undefined ? { settings: draft.settings } : {}),
      images,
      fonts
    })
    if (bytes.byteLength > MAXIMUM_DASHBOARD_FILE_SIZE) {
      throw new Error(t('share.file.tooLarge', { limit: MAXIMUM_DASHBOARD_FILE_SIZE / (1024 * 1024) }))
    }
    await decodeDashboardFile(bytes)
    const foundImages = new Set([...images.map((image) => image.id), ...leftOut.images])
    const foundFonts = new Set([...fonts.map((font) => font.id), ...leftOut.fonts])
    const wanted = tiers[tiers.length - 1] ?? leftOut
    return {
      bytes,
      missingImages: wanted.images.filter((id) => !foundImages.has(id)),
      missingFonts: wanted.fonts.filter((id) => !foundFonts.has(id)),
      leftOut: [...leftOut.images, ...leftOut.fonts]
    }
  }

  async absentFrom(stored: Buffer, draft: DashboardFileDraft): Promise<AbsentAssets> {
    if (draft.settings === undefined) return NOTHING_ABSENT
    const carried = carriedAssetIds(stored)
    const wanted = templateAssetIds(draft.configuration, templatePartsOf(draft.settings))
    const images = wanted.images.filter((id) => !carried.images.includes(id))
    const fonts = wanted.fonts.filter((id) => !carried.fonts.includes(id))
    const ownImages = new Set((await this.libraries.images.snapshot()).entries.map(({ id }) => id))
    const ownFonts = new Set((await this.libraries.fonts.list()).entries.map(({ id }) => id))
    return {
      missingImages: images.filter((id) => !ownImages.has(id)),
      missingFonts: fonts.filter((id) => !ownFonts.has(id)),
      leftOut: [
        ...images.filter((id) => ownImages.has(id)),
        ...fonts.filter((id) => ownFonts.has(id))
      ]
    }
  }

  async chooseSavePath(name: string, title: string, owner?: BrowserWindow): Promise<string | undefined> {
    const options: SaveDialogOptions = {
      title,
      buttonLabel: t('share.dialog.saveButton'),
      defaultPath: `${fileNameFor(name)}.${DASHBOARD_FILE_EXTENSION}`,
      filters: [{ name: t('share.dialog.filter'), extensions: [DASHBOARD_FILE_EXTENSION] }]
    }
    const chosen = owner ? await dialog.showSaveDialog(owner, options) : await dialog.showSaveDialog(options)
    if (chosen.canceled || !chosen.filePath) return undefined
    return extname(chosen.filePath).toLowerCase() === `.${DASHBOARD_FILE_EXTENSION}`
      ? chosen.filePath
      : `${chosen.filePath}.${DASHBOARD_FILE_EXTENSION}`
  }

  async chooseOpenPath(title: string, owner?: BrowserWindow): Promise<string | undefined> {
    const options: OpenDialogOptions = {
      title,
      properties: ['openFile'],
      filters: [{ name: t('share.dialog.filter'), extensions: [DASHBOARD_FILE_EXTENSION] }]
    }
    const chosen = owner ? await dialog.showOpenDialog(owner, options) : await dialog.showOpenDialog(options)
    return chosen.canceled ? undefined : chosen.filePaths[0]
  }

  async open(
    bytes: Buffer,
    expected: DashboardFileTemplate = 'dashboard'
  ): Promise<DashboardFileResult<OpenedDashboard>> {
    let content: DashboardFileContent
    try {
      content = isContainer(bytes) ? await decodeDashboardFile(bytes) : templateContent(bytes)
    } catch (error) {
      if (error instanceof DashboardFileFormatError) return failure(error.code, error.message)
      return failure('invalid_file', error instanceof Error ? error.message : t('share.file.damaged'))
    }
    if (templateOf(content) !== expected) {
      return failure('invalid_file', wrongTemplate(templateOf(content)))
    }

    let dashboard: DeviceConfiguration
    const converted = { removed: [] as string[], review: [] as string[] }
    try {
      dashboard = documentOf(parseDeviceConfigurationValue(content.configuration, 'stored', converted), 'dashboard')
    } catch (error) {
      if (this.isNewer(content.createdWith)) {
        return failure('newer_file', t('share.file.newerVersion', { version: content.createdWith?.app ?? '?' }))
      }
      return failure('invalid_file', error instanceof Error ? error.message : t('share.file.damaged'))
    }

    const report = { ...emptyOpenReport(), fieldsRemoved: converted.removed, fieldsToCheck: converted.review }
    let parts: TemplateParts | undefined
    let wanted: AssetIds
    try {
      parts = templatePartsOf(content.settings)
      wanted = templateAssetIds(dashboard, parts)
    } catch {
      return failure('invalid_file', t('share.file.damaged'))
    }
    const fonts = await importFonts(wanted.fonts, content.fonts, this.libraries, report)
    const carried = content.images.map((image) => image.id)
    const imageIds = [...new Set([...wanted.images, ...carried])]
    const images = await importImages(imageIds, content.images, this.libraries, report)
    report.fontsRenamed = [...fonts].map(([from, to]) => ({ from, to }))
    report.imagesRenamed = [...images].map(([from, to]) => ({ from, to }))
    if (report.fontsAdded.length > 0) this.fontsChanged()
    return {
      ok: true,
      value: {
        name: content.name,
        ...(content.description ? { description: content.description } : {}),
        configuration: renameDocumentAssets(dashboard, { images, fonts }),
        ...(parts ? { parts: renameTemplateParts(dashboard, parts, { images, fonts }) } : {}),
        report
      }
    }
  }

  private dashboardOf(json: string): DashboardFileResult<DeviceConfiguration> {
    try {
      return { ok: true, value: documentOf(parseDeviceConfigurationJson(json, 'stored'), 'dashboard') }
    } catch (error) {
      return failure('invalid_request', error instanceof Error ? error.message : t('share.errors.notSaved'))
    }
  }

  isNewer(createdWith: DashboardFileContent['createdWith']): boolean {
    if (createdWith?.schema !== undefined && createdWith.schema > CONFIGURATION_SCHEMA_VERSION) {
      return true
    }
    return isOlder(this.appVersion(), createdWith?.app)
  }
}

export function isDashboardFile(bytes: Buffer): boolean {
  if (isContainer(bytes)) return true
  const head = bytes.subarray(0, 4096).toString('utf8')
  return /"format"\s*:\s*"(pitrig|simcore)-dashboard-template"/.test(head)
}

function templateContent(bytes: Buffer): DashboardFileContent {
  if (bytes.byteLength > MAXIMUM_TEMPLATE_FILE_SIZE) {
    throw new DashboardFileFormatError('invalid_file', t('share.file.damaged'))
  }
  let value: unknown
  try {
    value = JSON.parse(bytes.toString('utf8'))
  } catch {
    throw new DashboardFileFormatError('invalid_file', t('share.file.damaged'))
  }
  const document = parseTemplateDocument(value)
  return {
    name: document.name,
    ...(document.description ? { description: document.description } : {}),
    configuration: document.configuration,
    images: [],
    fonts: []
  }
}

function fileNameFor(name: string): string {
  const printable = [...name].filter((character) => character.charCodeAt(0) >= 0x20).join('')
  const cleaned = printable
    .replace(/[<>:"/\\|?*]+/g, '-')
    .replace(/^[\s.-]+|[\s.]+$/g, '')
    .slice(0, 100)
  return cleaned || 'dashboard'
}

function failure<T>(code: DashboardFileError['code'], message: string): DashboardFileResult<T> {
  return { ok: false, error: { code, message } }
}
