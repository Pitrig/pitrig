import { readFile } from 'node:fs/promises'

import { FONT_FAMILY_PATTERN } from '../../shared/font-assets'
import {
  FONT_LIBRARY_FORMAT,
  FONT_LIBRARY_FORMAT_VERSION,
  MAXIMUM_FACE_SIZE,
  MINIMUM_FACE_SIZE,
  normalizeVariant,
  type FontLibraryError,
  type FontLibraryResult,
  type FontVariant
} from '../../shared/font-library'
import { t } from '@shared/ui-text'

export const FACE_EXTENSION = '.ttf'

const LEGACY_FONT_LIBRARY_FORMAT = 'simcore-font-library'

const SFNT_SIGNATURES = [0x00010000, 0x4f54544f, 0x74727565] as const
const SFNT_COLLECTION = 0x74746366
const COLLECTION_FIRST_FONT_OFFSET = 12
const TABLE_DIRECTORY_HEADER_SIZE = 12
const TABLE_COUNT_OFFSET = 4
const TABLE_RECORD_SIZE = 16
const TABLE_DATA_OFFSET = 8
const TABLE_LENGTH_OFFSET = 12

export interface StoredEntry {
  id: string
  name: string
  origin: 'imported' | 'google'
  category?: string
  source?: { family: string; variant: FontVariant }
  file: string
  bytes: number
  tabularDigits?: boolean
}

export interface StoredIndex {
  format: typeof FONT_LIBRARY_FORMAT
  format_version: number
  entries: StoredEntry[]
}

export async function readFaceFile(path: string): Promise<Uint8Array | undefined> {
  try {
    return new Uint8Array(await readFile(path))
  } catch {
    return undefined
  }
}

export function faceSizeProblem(byteLength: number): string | undefined {
  if (byteLength < MINIMUM_FACE_SIZE) return t('fonts.fontLibraryFiles.thatFileIsTooSmall')
  if (byteLength > MAXIMUM_FACE_SIZE) {
    return t('fonts.fontLibraryFiles.thatFaceIsLargerThan')
  }
  return undefined
}

export function faceProblem(bytes: Uint8Array): string | undefined {
  const size = faceSizeProblem(bytes.byteLength)
  if (size) return size
  const face = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const signature = face.getUint32(0)
  const valid =
    signature === SFNT_COLLECTION
      ? tablesWithinFace(face, face.getUint32(COLLECTION_FIRST_FONT_OFFSET))
      : SFNT_SIGNATURES.some((candidate) => candidate === signature) && tablesWithinFace(face, 0)
  return valid ? undefined : t('fonts.fontLibraryFiles.thatFileIsNotA')
}

function tablesWithinFace(face: DataView, directory: number): boolean {
  const records = directory + TABLE_DIRECTORY_HEADER_SIZE
  if (records > face.byteLength) return false
  const tableCount = face.getUint16(directory + TABLE_COUNT_OFFSET)
  if (records + tableCount * TABLE_RECORD_SIZE > face.byteLength) return false
  for (let index = 0; index < tableCount; index += 1) {
    const record = records + index * TABLE_RECORD_SIZE
    const end =
      face.getUint32(record + TABLE_DATA_OFFSET) + face.getUint32(record + TABLE_LENGTH_OFFSET)
    if (end > face.byteLength) return false
  }
  return true
}

export function displayName(family: string, variant: FontVariant): string {
  const normalized = normalizeVariant(variant)
  const italic = normalized.endsWith('italic')
  const weight = italic ? normalized.slice(0, -'italic'.length) : normalized
  const weightName = WEIGHT_NAMES[weight] ?? weight
  const parts = [family]
  if (weightName) parts.push(weightName)
  if (italic) parts.push('Italic')
  return parts.join(' ')
}

const WEIGHT_NAMES: Readonly<Record<string, string>> = {
  '100': 'Thin',
  '200': 'ExtraLight',
  '300': 'Light',
  '400': '',
  '500': 'Medium',
  '600': 'SemiBold',
  '700': 'Bold',
  '800': 'ExtraBold',
  '900': 'Black'
}

export function parseIndex(value: unknown): StoredIndex {
  if (typeof value !== 'object' || value === null) throw new Error(t('fonts.fontLibraryFiles.notAnObject'))
  const record = value as Record<string, unknown>
  if (record.format !== FONT_LIBRARY_FORMAT && record.format !== LEGACY_FONT_LIBRARY_FORMAT) {
    throw new Error(t('fonts.fontLibraryFiles.notAFontLibrary'))
  }
  const entries = Array.isArray(record.entries) ? record.entries : []
  return {
    format: FONT_LIBRARY_FORMAT,
    format_version: FONT_LIBRARY_FORMAT_VERSION,
    entries: entries.filter(isStoredEntry)
  }
}

function isStoredEntry(value: unknown): value is StoredEntry {
  if (typeof value !== 'object' || value === null) return false
  const entry = value as Record<string, unknown>
  return (
    typeof entry.id === 'string' &&
    FONT_FAMILY_PATTERN.test(entry.id) &&
    typeof entry.name === 'string' &&
    (entry.origin === 'imported' || entry.origin === 'google') &&
    typeof entry.file === 'string' &&
    entry.file === `${entry.id}${FACE_EXTENSION}` &&
    typeof entry.bytes === 'number'
  )
}

export function optionalTabular(tabular: boolean | undefined): { tabularDigits?: boolean } {
  return tabular === undefined ? {} : { tabularDigits: tabular }
}

export function failure<T>(code: FontLibraryError['code'], message: string): FontLibraryResult<T> {
  return { ok: false, error: { code, message } }
}

export function messageOf(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}
