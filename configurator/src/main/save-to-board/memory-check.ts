import { CONTROL_PREFIX } from '../../shared/control-protocol'
import type { ConfigurationDocumentId } from '../../shared/configuration-schema'
import { BOARD_PROFILES, type DeviceInfo, type DeviceSession } from '../../shared/device'
import { documentImageIds } from '../../shared/document-assets'
import { FONT_PACKAGE_DATA_OFFSET } from '../../shared/font-library'
import {
  alignImageOffset,
  imageAssetBytes,
  IMAGE_COLOR_FORMATS,
  type InstalledImage
} from '../../shared/image-assets'
import type { ImageDeliveryPlan, ImageLibraryEntry } from '../../shared/image-library'
import type { DeviceService } from '../device/device-service'
import { parseDeviceInfo } from '../device/protocol/protocol-parsers'
import type { BuiltFontPackage } from '../font-assets/font-package'
import type { ImageLibraryService } from '../image-library/image-library-service'
import { stepFailure, type SaveStep } from './save-results'
import { t } from '@shared/ui-text'

type DecodedImage = Pick<ImageLibraryEntry, 'width' | 'height' | 'format' | 'frameCount'>

export type BoardMemory = Pick<
  DeviceInfo,
  'psramFree' | 'psramLargest' | 'fontMemory' | 'imageMemory'
>

const INFO_PREFIX = `${CONTROL_PREFIX}OK:INFO:`
const RUNTIME_MEMORY_MARGIN = 512 * 1024

export async function boardMemory(deviceService: DeviceService): Promise<BoardMemory | undefined> {
  const reply = await deviceService.sendCommandLine(`${CONTROL_PREFIX}INFO`)
  const line = reply?.ok ? reply.value.find((candidate) => candidate.startsWith(INFO_PREFIX)) : undefined
  if (line === undefined) return undefined
  try {
    const { psramFree, psramLargest, fontMemory, imageMemory } = parseDeviceInfo(line)
    return { psramFree, psramLargest, fontMemory, imageMemory }
  } catch {
    return undefined
  }
}

export async function fitsBoardMemory(input: {
  session: DeviceSession
  memory: BoardMemory | undefined
  fontPackage: BuiltFontPackage | undefined
  dashboardFamilies: readonly string[]
  images: ImageDeliveryPlan | undefined
  library: ImageLibraryService
}): Promise<SaveStep<void>> {
  const memory = awaitsRestart(input.session) ? undefined : input.memory
  const held =
    memory?.fontMemory !== undefined && memory.imageMemory !== undefined
      ? memory.fontMemory + memory.imageMemory
      : heldNow(input.session)
  const free = memory?.psramFree
  const available =
    free === undefined
      ? BOARD_PROFILES[input.session.info.boardId]?.assetMemoryBytes
      : Math.max(0, free + held - RUNTIME_MEMORY_MARGIN)
  if (available === undefined) return { ok: true, value: undefined }
  const fonts = faceBytes(input.fontPackage?.bytes.byteLength ?? boardPackageSize(input.session))
  const images = await plannedImageBytes(input.session, input.images, input.library)
  const needed = fonts + images
  if (needed <= available || needed <= held) return { ok: true, value: undefined }
  const sizes = {
    fonts: Math.ceil(fonts / 1024),
    images: Math.ceil(images / 1024),
    available: Math.floor(available / 1024)
  }
  const boardFonts = !input.fontPackage && holdsOtherFonts(input.session, input.dashboardFamilies)
  return stepFailure(
    'assets_too_large',
    boardFonts
      ? t('save.memoryCheck.tooLargeBoardFonts', sizes)
      : t('save.memoryCheck.tooLarge', sizes)
  )
}

function holdsOtherFonts(session: DeviceSession, families: readonly string[]): boolean {
  const installed = session.fontAssets
  if (!installed?.packageAvailable) return false
  return installed.families.some((family) => !families.includes(family))
}

export async function imageBufferNeedsRestart(
  board: { session: DeviceSession; changed: readonly ConfigurationDocumentId[] },
  plan: ImageDeliveryPlan | undefined,
  input: {
    restarts: boolean
    library: ImageLibraryService
    memory: () => Promise<BoardMemory | undefined>
  }
): Promise<boolean> {
  const applies =
    board.changed.includes('dashboard') &&
    !board.changed.includes('protocol') &&
    !input.restarts &&
    !awaitsRestart(board.session)
  const memory = applies ? await input.memory() : undefined
  const largest = memory?.psramLargest
  if (largest === undefined) return false
  const images = await plannedImageBytes(board.session, plan, input.library)
  const buffer = memory?.imageMemory ?? heldImages(board.session)
  return images > buffer && images > largest
}

export function awaitsRestart(session: DeviceSession | undefined): boolean {
  return (
    (session?.restartOwed ?? false) ||
    (session?.fontAssets?.rebootRequired ?? false) ||
    (session?.imageAssets?.rebootRequired ?? false)
  )
}

function heldNow(session: DeviceSession): number {
  return faceBytes(boardPackageSize(session)) + heldImages(session)
}

function heldImages(session: DeviceSession): number {
  const onBoard = session.imageAssets?.images ?? []
  return documentImageIds(session.configuration).reduce(
    (total, id) => total + decodedBytes(boardImage(onBoard, id)),
    0
  )
}

function boardPackageSize(session: DeviceSession): number {
  const installed = session.fontAssets
  return installed?.packageAvailable ? installed.packageSize : 0
}

function faceBytes(packageSize: number): number {
  return Math.max(0, packageSize - FONT_PACKAGE_DATA_OFFSET)
}

async function plannedImageBytes(
  session: DeviceSession,
  plan: ImageDeliveryPlan | undefined,
  library: ImageLibraryService
): Promise<number> {
  if (!plan) return 0
  const { entries } = await library.snapshot()
  const onBoard = session.imageAssets?.images ?? []
  return plan.needed.reduce((total, id) => {
    const fromLibrary = entries.find((candidate) => candidate.id === id)
    const fromBoard = boardImage(onBoard, id)
    return total + decodedBytes(plan.install ? (fromLibrary ?? fromBoard) : (fromBoard ?? fromLibrary))
  }, 0)
}

function boardImage(images: readonly InstalledImage[], id: string): DecodedImage | undefined {
  const image = images.find((candidate) => candidate.name === id)
  const format = IMAGE_COLOR_FORMATS.find((candidate) => candidate === image?.format)
  if (!image || !format) return undefined
  return { width: image.width, height: image.height, format, frameCount: image.frameCount }
}

function decodedBytes(image: DecodedImage | undefined): number {
  if (!image) return 0
  const frame = imageAssetBytes(image.width, image.height, image.format)
  return alignImageOffset(frame * Math.max(1, image.frameCount))
}
