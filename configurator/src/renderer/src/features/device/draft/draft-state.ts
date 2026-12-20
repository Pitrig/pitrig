import type { ConfigurationDocumentId } from '@shared/configuration-schema'
import type { ValidationResult } from '@shared/configuration-validate'
import { MAXIMUM_IMAGES, MAXIMUM_IMAGE_PACKAGE_SIZE } from '@shared/image-assets'
import type { ImageDeliveryPlan } from '@shared/image-library'
import { boardName } from '@shared/board-names'
import { boardSchemaReason, newerDocumentsReason } from '@shared/newer-documents'
import { useImageLibraryStore } from '@/features/image-assets/image-library-store'
import { useBoardActivityReason } from '../board-activity'
import { useConnectionStore } from '../connection-store'
import { useDraftStore } from './draft-store'
import { compare, inspect, planImages } from './draft-inspection'
import { t } from '@shared/ui-text'

interface DraftState {
  parsed: ValidationResult
  stored: ValidationResult
  dirty: boolean
  dirtyDocuments: ConfigurationDocumentId[]
  unappliedDocuments: ConfigurationDocumentId[]
  boardShowsDraft: boolean
  connected: boolean
  safeMode: boolean
  boardMismatch: boolean
  missingFamilies: string[]
  imagePlan: ImageDeliveryPlan
  documentSaveBlockedReason?: string
  imageSaveBlockedReason?: string
  saveBlockedReason?: string
  liveApplyBlockedReason?: string
  liveApplyAllowed: boolean
}

export function useDraftState(): DraftState {
  const session = useConnectionStore((state) => state.session)
  const status = useConnectionStore((state) => state.status)
  const draft = useDraftStore((state) => state.draft)
  const hasLocalDraft = useDraftStore((state) => state.hasLocalDraft)
  const activeConfiguration = useDraftStore((state) => state.activeConfiguration)
  const runningConfiguration = useDraftStore((state) => state.runningConfiguration)
  const editing = useDraftStore((state) => state.editDepth > 0 && state.editRecorded)
  const imageLibrary = useImageLibraryStore((state) => state.snapshot)
  const busyReason = useBoardActivityReason()

  const { parsed, stored, missingFamilies } = inspect(
    draft,
    hasLocalDraft,
    session?.fontAssets?.families,
    editing
  )

  const compared = hasLocalDraft ? draft : undefined
  const dirtyDocuments = compare(compared, session ? activeConfiguration : undefined)
  const unappliedDocuments = compare(compared, session ? runningConfiguration : undefined)
  const dirty = dirtyDocuments.length > 0
  const connected = status === 'connected' && Boolean(session)
  const safeMode = session?.info.health?.safeMode ?? false
  const boardMismatch =
    stored.ok && session ? stored.configuration.board !== session.info.boardId : false
  const boardBlocker = session
    ? (newerDocumentsReason(session) ?? boardSchemaReason(session.info.schemaVersion))
    : undefined
  const imagePlan = planImages(
    parsed.ok ? parsed.configuration : undefined,
    imageLibrary,
    session?.imageAssets
  )
  const fontsPending = missingFamilies.length > 0 && Boolean(session?.fontAssets?.storageAvailable)
  const assetsPending = !safeMode && (fontsPending || imagePlan.install)
  const imageBlocker = connected && !safeMode ? imageBlockerReason(imagePlan) : undefined

  const documentSaveBlockedReason = !connected
    ? t('device.draftState.connectBeforeSaving')
    : boardBlocker
      ? boardBlocker
      : boardMismatch
      ? t('device.draftState.localTargetsOtherBoard', {
          board: stored.ok ? boardName(stored.configuration.board) : t('device.draftState.anotherBoard'),
          boardId: boardName(session?.info.boardId ?? '')
        })
      : !parsed.ok
        ? parsed.error
        : !session?.info.storageAvailable
          ? t('device.draftState.noStorage')
          : undefined
  const saveBlockedReason =
    busyReason ??
    documentSaveBlockedReason ??
    imageBlocker ??
    (!dirty && !assetsPending && !safeMode ? t('device.draftState.alreadyMatches') : undefined)

  const liveApplyBlockedReason = busyReason ?? boardBlocker ?? liveApplyBlocker({
    connected,
    safeMode,
    parsed,
    boardMismatch,
    boardId: session?.info.boardId,
    missingFamilies,
    missingImages: imagePlan.missingOnBoard
  })

  return {
    parsed,
    stored,
    dirty,
    dirtyDocuments,
    unappliedDocuments,
    boardShowsDraft: connected && unappliedDocuments.length === 0,
    connected,
    safeMode,
    boardMismatch,
    missingFamilies,
    imagePlan,
    documentSaveBlockedReason,
    imageSaveBlockedReason: imageBlocker,
    saveBlockedReason,
    liveApplyBlockedReason,
    liveApplyAllowed: liveApplyBlockedReason === undefined
  }
}

function liveApplyBlocker(state: {
  connected: boolean
  safeMode: boolean
  parsed: ValidationResult
  boardMismatch: boolean
  boardId?: string
  missingFamilies: string[]
  missingImages: string[]
}): string | undefined {
  if (!state.connected) return t('device.draftState.connectAPitrigBoardTo')
  if (state.safeMode) {
    return t('device.draftState.theBoardIsInSafe')
  }
  if (!state.parsed.ok) {
    return t('device.draftState.theDraftIsNotValid', { error: state.parsed.error })
  }
  if (state.boardMismatch) {
    return t('device.draftState.theDraftTargetsBoardThe', { board: boardName(state.parsed.configuration.board), boardId: boardName(state.boardId ?? '') })
  }
  if (state.missingFamilies.length > 0) {
    return t('device.draftState.theBoardLacksJoinSaving', { join: state.missingFamilies.join(', ') })
  }
  if (state.missingImages.length > 0) {
    return t('device.draftState.theBoardLacksImages', { images: state.missingImages.join(', ') })
  }
  return undefined
}

function imageBlockerReason(plan: ImageDeliveryPlan): string | undefined {
  switch (plan.blocker) {
    case 'unavailable':
      return t('save.imageDelivery.unavailable', { images: plan.unavailable.join(', ') })
    case 'board_only':
      return t('save.imageDelivery.boardOnly', {
        images: plan.notOnPc.join(', '),
        pending: [...plan.missingOnBoard, ...plan.differing].join(', ')
      })
    case 'too_many':
      return t('save.imageDelivery.tooMany', { count: plan.needed.length, maximum: MAXIMUM_IMAGES })
    case 'too_large':
      return t('save.imageDelivery.tooLarge', {
        size: Math.ceil(plan.packageSize / 1024),
        limit: Math.floor(MAXIMUM_IMAGE_PACKAGE_SIZE / 1024)
      })
    case 'no_storage':
      return t('save.imageDelivery.noStorage')
    default:
      return undefined
  }
}
