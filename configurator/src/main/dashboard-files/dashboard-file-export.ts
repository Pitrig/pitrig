import {
  MAXIMUM_DASHBOARD_FILE_FONTS,
  type DashboardShareSummary,
  type SharedFontSource
} from '../../shared/dashboard-files'
import { documentFamilyIds, documentImageIds } from '../../shared/document-assets'
import type { DeviceConfiguration } from '../../shared/device'
import { MAXIMUM_FACE_SIZE, type FontLibraryEntry } from '../../shared/font-library'
import { MAXIMUM_IMAGES } from '../../shared/image-assets'
import type { AssetIds } from '../../shared/template-assets'
import { MAXIMUM_TEMPLATE_NAME } from '../../shared/templates'
import { faceProblem } from '../font-library/font-library-files'
import type { AssetLibraries } from './dashboard-asset-import'
import { MAXIMUM_DECODED_BYTES, type FileFont, type FileImage } from './dashboard-file-format'

const HEADER_ALLOWANCE = 2048
const FONT_RATIO = 0.6
const TEXT_RATIO = 0.15

export async function summarizeShare(
  dashboard: DeviceConfiguration,
  libraries: AssetLibraries
): Promise<DashboardShareSummary> {
  const library = new Map(
    (await libraries.images.snapshot()).entries.map((entry) => [entry.id, entry])
  )
  const faces = await fontEntries(libraries)
  const images = documentImageIds(dashboard).map((id) => ({ id, included: library.has(id) }))
  const fonts = documentFamilyIds(dashboard).map((id) => ({ id, source: fontSource(faces.get(id)) }))
  const imageBytes = images.reduce((sum, image) => sum + (library.get(image.id)?.storedBytes ?? 0), 0)
  const fontBytes = fonts.reduce(
    (sum, font) => sum + (font.source === 'embedded' ? (faces.get(font.id)?.bytes ?? 0) : 0),
    0
  )
  const textBytes = Buffer.byteLength(JSON.stringify(dashboard), 'utf8')
  return {
    images,
    fonts,
    estimatedBytes: Math.round(
      HEADER_ALLOWANCE + imageBytes + fontBytes * FONT_RATIO + textBytes * TEXT_RATIO
    )
  }
}

export interface GatheredShare {
  images: FileImage[]
  fonts: FileFont[]
  leftOut: AssetIds
}

export async function gatherShare(
  tiers: readonly AssetIds[],
  libraries: AssetLibraries
): Promise<GatheredShare> {
  const faces = await fontEntries(libraries)
  const images: FileImage[] = []
  const fonts: FileFont[] = []
  const leftOut: AssetIds = { images: [], fonts: [] }
  const seen = { images: new Set<string>(), fonts: new Set<string>() }
  let decoded = 0
  for (const [tier, wanted] of tiers.entries()) {
    const hasRoom = (count: number, maximum: number, size: number): boolean =>
      tier === 0 || (count < maximum && decoded + size <= MAXIMUM_DECODED_BYTES)
    for (const id of wanted.images.filter((entry) => !seen.images.has(entry))) {
      seen.images.add(id)
      const image = await fileImage(id, libraries)
      if (!image) continue
      const size = image.planes.byteLength
      if (hasRoom(images.length, MAXIMUM_IMAGES, size)) {
        images.push(image)
        decoded += size
      } else leftOut.images.push(id)
    }
    for (const id of wanted.fonts.filter((entry) => !seen.fonts.has(entry))) {
      seen.fonts.add(id)
      const font = await fileFont(id, faces.get(id), libraries)
      if (!font) continue
      const size = font.source === 'embedded' ? MAXIMUM_FACE_SIZE : 0
      if (hasRoom(fonts.length, MAXIMUM_DASHBOARD_FILE_FONTS, size)) {
        fonts.push(font)
        decoded += size
      } else leftOut.fonts.push(id)
    }
  }
  return { images, fonts, leftOut }
}

async function fileImage(id: string, libraries: AssetLibraries): Promise<FileImage | undefined> {
  const planes = await libraries.images.readPlanes(id)
  if (!planes) return undefined
  return {
    id,
    width: planes.width,
    height: planes.height,
    frameCount: planes.frameCount,
    format: planes.format,
    planes: planes.bytes
  }
}

async function fileFont(
  id: string,
  entry: FontLibraryEntry | undefined,
  libraries: AssetLibraries
): Promise<FileFont | undefined> {
  const source = fontSource(entry)
  if (!entry || source === 'missing') return undefined
  const reference = entry.source && fits(entry.source.family) && fits(entry.source.variant)
    ? { family: entry.source.family, variant: entry.source.variant }
    : undefined
  if (source === 'builtin') return { id, source, ...(reference ?? {}) }
  if (source === 'google' && reference) return { id, source, ...reference }
  const bytes = await libraries.fonts.readFace(id)
  if (!bytes || faceProblem(bytes)) return undefined
  const name = entry.name.trim().slice(0, MAXIMUM_TEMPLATE_NAME).trim() || id
  return { id, source: 'embedded', name, bytes }
}

function fontSource(entry: FontLibraryEntry | undefined): SharedFontSource {
  if (!entry) return 'missing'
  if (entry.origin === 'bundled') return 'builtin'
  if (entry.origin === 'google' && entry.source && fits(entry.source.family)) return 'google'
  return 'embedded'
}

async function fontEntries(libraries: AssetLibraries): Promise<Map<string, FontLibraryEntry>> {
  return new Map((await libraries.fonts.list()).entries.map((entry) => [entry.id, entry]))
}

function fits(text: string | undefined): text is string {
  return typeof text === 'string' && text.trim().length > 0 && text.length <= MAXIMUM_TEMPLATE_NAME
}
