import { documentsDiffering } from '@shared/configuration-documents'
import type { ConfigurationDocumentId } from '@shared/configuration-schema'
import {
  validateDraft,
  type DraftValidation,
  type ValidationResult
} from '@shared/configuration-validate'
import { PITRIG_BOARD_IDS, type DeviceConfiguration } from '@shared/device'
import { documentImageIds } from '@shared/document-assets'
import type { ImageAssetState } from '@shared/image-assets'
import {
  planImageDelivery,
  type ImageDeliveryPlan,
  type ImageLibrarySnapshot
} from '@shared/image-library'
import {
  collectFontRequirements,
  missingFontFamilies
} from '@/features/font-library/font-requirements'
import { t } from '@shared/ui-text'

export interface DraftInspection {
  parsed: ValidationResult
  stored: ValidationResult
  missingFamilies: string[]
}

let inspection:
  | {
      draft: DeviceConfiguration | undefined
      hasLocalDraft: boolean
      installed: readonly string[] | undefined
      value: DraftInspection
    }
  | undefined

interface DiffMemo {
  draft: DeviceConfiguration | undefined
  board: DeviceConfiguration | undefined
  value: ConfigurationDocumentId[]
}

const DIFF_MEMOS = 3
const diffMemos: DiffMemo[] = []

let imageMemo:
  | {
      configuration: DeviceConfiguration | undefined
      library: ImageLibrarySnapshot
      board: ImageAssetState | undefined
      value: ImageDeliveryPlan
    }
  | undefined

export function inspect(
  draft: DeviceConfiguration | undefined,
  hasLocalDraft: boolean,
  installed: readonly string[] | undefined,
  editing: boolean
): DraftInspection {
  if (
    inspection &&
    (editing || inspection.draft === draft) &&
    inspection.hasLocalDraft === hasLocalDraft &&
    inspection.installed === installed
  ) {
    return inspection.value
  }
  const { draft: parsed, stored } = parseDraft(draft, hasLocalDraft)
  const value = {
    parsed,
    stored,
    missingFamilies: missingFontFamilies(
      parsed.ok ? collectFontRequirements(parsed.configuration) : [],
      installed ?? []
    )
  }
  inspection = { draft, hasLocalDraft, installed, value }
  return value
}

export function compare(
  draft: DeviceConfiguration | undefined,
  board: DeviceConfiguration | undefined
): ConfigurationDocumentId[] {
  const hit = diffMemos.find((entry) => entry.draft === draft && entry.board === board)
  if (hit) return hit.value
  const value = documentsDiffering(draft, board)
  diffMemos.unshift({ draft, board, value })
  diffMemos.length = Math.min(diffMemos.length, DIFF_MEMOS)
  return value
}

export function planImages(
  configuration: DeviceConfiguration | undefined,
  library: ImageLibrarySnapshot,
  board: ImageAssetState | undefined
): ImageDeliveryPlan {
  if (
    imageMemo &&
    imageMemo.configuration === configuration &&
    imageMemo.library === library &&
    imageMemo.board === board
  ) {
    return imageMemo.value
  }
  const value = planImageDelivery({
    needed: documentImageIds(configuration),
    library: library.entries,
    board,
    installed: library.installed
  })
  imageMemo = { configuration, library, board, value }
  return value
}

function parseDraft(
  draft: DeviceConfiguration | undefined,
  hasLocalDraft: boolean
): DraftValidation {
  if (!hasLocalDraft || !draft) {
    const missing: ValidationResult = { ok: false, error: t('device.draftState.noLocalConfiguration') }
    return { stored: missing, draft: missing }
  }
  return validateDraft(draft, PITRIG_BOARD_IDS)
}
