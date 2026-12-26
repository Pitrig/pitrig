import { MAXIMUM_CONFIGURATION_TEXT_SIZE } from '../../shared/configuration-documents'
import type { ApplicationConfiguration } from '../../shared/configuration-schema'
import {
  DASHBOARD_FILE_FORMAT_VERSION,
  MAXIMUM_DASHBOARD_FILE_FONTS
} from '../../shared/dashboard-files'
import { FONT_FAMILY_PATTERN } from '../../shared/font-assets'
import { MAXIMUM_FACE_SIZE } from '../../shared/font-library'
import {
  IMAGE_COLOR_FORMATS,
  IMAGE_ID_PATTERN,
  MAXIMUM_IMAGES,
  MAXIMUM_IMAGE_DIMENSION,
  MAXIMUM_SPRITE_FRAMES,
  imageAssetBytes,
  type ImageColorFormat
} from '../../shared/image-assets'
import { withSplitLayers } from '../../shared/layer-lists'
import {
  MAXIMUM_TEMPLATE_DESCRIPTION,
  MAXIMUM_TEMPLATE_NAME,
  TEMPLATE_FORMAT
} from '../../shared/templates'
import {
  damaged,
  isRecord,
  newer,
  openContainer,
  packContainer,
  type OpenedContainer
} from './dashboard-file-container'
import { t } from '@shared/ui-text'

export const MAXIMUM_DECODED_BYTES = 96 * 1024 * 1024
const MAXIMUM_SETTINGS_SIZE = 4 * 1024 * 1024

export interface FileImage {
  id: string
  width: number
  height: number
  frameCount: number
  format: ImageColorFormat
  planes: Buffer
}

export type FileFont =
  | { id: string; source: 'builtin'; family?: string; variant?: string }
  | { id: string; source: 'google'; family: string; variant: string }
  | { id: string; source: 'embedded'; name: string; bytes: Uint8Array }

export type DashboardFileTemplate = 'dashboard' | 'widget'

export interface DashboardFileContent {
  name: string
  description?: string
  createdWith?: { app?: string; schema?: number }
  template?: DashboardFileTemplate
  configuration: unknown
  settings?: unknown
  images: FileImage[]
  fonts: FileFont[]
}

export type DashboardFileHeader = Omit<DashboardFileContent, 'images' | 'fonts'>

export function templateOf(content: Pick<DashboardFileContent, 'template'>): DashboardFileTemplate {
  return content.template ?? 'dashboard'
}

export function wrongTemplate(found: DashboardFileTemplate): string {
  return found === 'widget' ? t('share.file.isWidget') : t('share.file.isDashboard')
}

export async function encodeDashboardFile(content: DashboardFileContent): Promise<Buffer> {
  refuseUnreadable(content)
  const configuration = withSplitLayers(content.configuration as ApplicationConfiguration)
  const payloads: Uint8Array[] = [Buffer.from(JSON.stringify(configuration), 'utf8')]
  const blobOf = (bytes: Uint8Array): number => payloads.push(bytes) - 1
  const images = content.images.map((image) => ({
    id: image.id,
    width: image.width,
    height: image.height,
    frames: image.frameCount,
    color_format: image.format,
    blob: blobOf(image.planes)
  }))
  const fonts = content.fonts.map((font) =>
    font.source === 'embedded'
      ? { id: font.id, source: font.source, name: font.name, blob: blobOf(font.bytes) }
      : font
  )
  const settings =
    content.settings === undefined ? undefined : blobOf(settingsBytes(content.settings))
  return packContainer(
    {
      format: TEMPLATE_FORMAT,
      format_version: DASHBOARD_FILE_FORMAT_VERSION,
      name: content.name,
      ...(content.description ? { description: content.description } : {}),
      ...(content.createdWith ? { created_with: content.createdWith } : {}),
      ...(content.template === 'widget' ? { template: content.template } : {}),
      configuration: { blob: 0 },
      ...(settings !== undefined ? { settings: { blob: settings } } : {}),
      images,
      fonts
    },
    payloads
  )
}

function settingsBytes(settings: unknown): Buffer {
  const bytes = Buffer.from(JSON.stringify(settings), 'utf8')
  if (bytes.byteLength > MAXIMUM_SETTINGS_SIZE) {
    throw new Error(t('share.file.tooLarge', { limit: MAXIMUM_SETTINGS_SIZE / (1024 * 1024) }))
  }
  return bytes
}

function refuseUnreadable({ images, fonts }: DashboardFileContent): void {
  if (images.length > MAXIMUM_IMAGES) {
    throw new Error(
      t('save.imageDelivery.tooMany', { count: images.length, maximum: MAXIMUM_IMAGES })
    )
  }
  if (fonts.length > MAXIMUM_DASHBOARD_FILE_FONTS) {
    throw new Error(
      t('validation.fonts.configurationReferencesMoreThanMaximum', { mAXIMUM_FONT_FAMILIES: MAXIMUM_DASHBOARD_FILE_FONTS })
    )
  }
  const embedded = fonts.filter((font) => font.source === 'embedded').length
  const decoded = images.reduce((sum, image) => sum + image.planes.byteLength, embedded * MAXIMUM_FACE_SIZE)
  if (decoded > MAXIMUM_DECODED_BYTES) {
    throw new Error(t('share.file.tooLarge', { limit: MAXIMUM_DECODED_BYTES / (1024 * 1024) }))
  }
}

export async function readDashboardFileHeader(bytes: Buffer): Promise<DashboardFileHeader> {
  return readHeader(openContainer(bytes))
}

export async function decodeDashboardFile(bytes: Buffer): Promise<DashboardFileContent> {
  const container = openContainer(bytes)
  const content = await readHeader(container)
  const budget = { left: MAXIMUM_DECODED_BYTES }
  const images = await decodeImages(container.header.images, container, budget)
  const fonts = await decodeFonts(container.header.fonts, container, budget)
  return { ...content, images, fonts }
}

async function readHeader(container: OpenedContainer): Promise<DashboardFileHeader> {
  const header = container.header
  const createdWith = parseCreatedWith(header.created_with)
  if (header.format !== TEMPLATE_FORMAT) throw damaged()
  const version = header.format_version
  if (!Number.isSafeInteger(version) || (version as number) < 2) throw damaged()
  if ((version as number) > DASHBOARD_FILE_FORMAT_VERSION) throw newer(createdWith?.app)
  const name = typeof header.name === 'string' ? header.name.trim() : ''
  if (name.length === 0 || name.length > MAXIMUM_TEMPLATE_NAME) throw damaged()
  const description = header.description
  if (
    description !== undefined &&
    (typeof description !== 'string' || description.length > MAXIMUM_TEMPLATE_DESCRIPTION)
  ) {
    throw damaged()
  }
  if (!isRecord(header.configuration)) throw damaged()
  const text = await container.blob(header.configuration.blob, MAXIMUM_CONFIGURATION_TEXT_SIZE)
  let configuration: unknown
  try {
    configuration = JSON.parse(text.toString('utf8'))
  } catch {
    throw damaged()
  }
  const settings = await readSettings(container)
  return {
    name,
    ...(description ? { description } : {}),
    ...(createdWith ? { createdWith } : {}),
    ...(header.template === 'widget' ? { template: 'widget' as const } : {}),
    configuration,
    ...(settings !== undefined ? { settings } : {})
  }
}

async function readSettings(container: OpenedContainer): Promise<unknown> {
  const entry = container.header.settings
  if (!isRecord(entry)) return undefined
  try {
    const text = await container.blob(entry.blob, MAXIMUM_SETTINGS_SIZE)
    return JSON.parse(text.toString('utf8'))
  } catch {
    return undefined
  }
}

async function decodeImages(
  value: unknown,
  container: OpenedContainer,
  budget: { left: number }
): Promise<FileImage[]> {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > MAXIMUM_IMAGES) throw damaged()
  const seen = new Set<string>()
  const images: FileImage[] = []
  for (const entry of value) {
    if (!isRecord(entry)) throw damaged()
    const { id, width, height, frames, color_format: format } = entry
    if (
      typeof id !== 'string' ||
      !IMAGE_ID_PATTERN.test(id) ||
      seen.has(id) ||
      !isCount(width, MAXIMUM_IMAGE_DIMENSION) ||
      !isCount(height, MAXIMUM_IMAGE_DIMENSION) ||
      !isCount(frames, MAXIMUM_SPRITE_FRAMES) ||
      !IMAGE_COLOR_FORMATS.includes(format as ImageColorFormat)
    ) {
      throw damaged()
    }
    seen.add(id)
    const expected =
      imageAssetBytes(width as number, height as number, format as ImageColorFormat) *
      (frames as number)
    spend(budget, expected)
    const planes = await container.blob(entry.blob, expected)
    if (planes.byteLength !== expected) throw damaged()
    images.push({
      id,
      width: width as number,
      height: height as number,
      frameCount: frames as number,
      format: format as ImageColorFormat,
      planes
    })
  }
  return images
}

async function decodeFonts(
  value: unknown,
  container: OpenedContainer,
  budget: { left: number }
): Promise<FileFont[]> {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > MAXIMUM_DASHBOARD_FILE_FONTS) throw damaged()
  const seen = new Set<string>()
  const fonts: FileFont[] = []
  for (const entry of value) {
    if (!isRecord(entry) || typeof entry.id !== 'string' || !FONT_FAMILY_PATTERN.test(entry.id)) {
      throw damaged()
    }
    if (seen.has(entry.id)) throw damaged()
    seen.add(entry.id)
    const family = shortText(entry.family)
    const variant = shortText(entry.variant)
    if (entry.source === 'builtin') {
      fonts.push({
        id: entry.id,
        source: 'builtin',
        ...(family && variant ? { family, variant } : {})
      })
    } else if (entry.source === 'google') {
      if (!family || !variant) throw damaged()
      fonts.push({ id: entry.id, source: 'google', family, variant })
    } else if (entry.source === 'embedded') {
      const name = shortText(entry.name)
      if (!name) throw damaged()
      spend(budget, MAXIMUM_FACE_SIZE)
      const bytes = new Uint8Array(await container.blob(entry.blob, MAXIMUM_FACE_SIZE))
      fonts.push({ id: entry.id, source: 'embedded', name, bytes })
    }
  }
  return fonts
}

function parseCreatedWith(value: unknown): DashboardFileContent['createdWith'] {
  if (!isRecord(value)) return undefined
  const app = typeof value.app === 'string' && value.app.length <= 32 ? value.app : undefined
  const schema = Number.isSafeInteger(value.schema) ? (value.schema as number) : undefined
  return app === undefined && schema === undefined
    ? undefined
    : { ...(app ? { app } : {}), ...(schema !== undefined ? { schema } : {}) }
}

function spend(budget: { left: number }, bytes: number): void {
  budget.left -= bytes
  if (budget.left < 0) throw damaged()
}

function shortText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed.length > 0 && trimmed.length <= MAXIMUM_TEMPLATE_NAME ? trimmed : undefined
}

function isCount(value: unknown, maximum: number): boolean {
  return Number.isSafeInteger(value) && (value as number) >= 1 && (value as number) <= maximum
}
