import { configurationsEqual } from '@shared/configuration-access'
import { CONFIGURATION_DOCUMENT_IDS } from '@shared/configuration-schema'
import type { DeviceInfo, DeviceSession, DeviceState } from '@shared/device'
import { boardModel } from '@/features/boards/boards-store'
import { showWorkOf } from '@/features/boards/work-shelf'
import { boardReturns, useConnectionStore, type ConnectionState } from './connection-store'
import { adoptedDraft } from './draft/draft-history'
import { adopt, useDraftStore, type DraftStoreState } from './draft/draft-store'

function sameGenerations(left: DeviceInfo, right: DeviceInfo): boolean {
  return CONFIGURATION_DOCUMENT_IDS.every(
    (id) => left.documents[id].generation === right.documents[id].generation
  )
}

function restartedBehind(before: DeviceInfo | undefined, after: DeviceInfo): boolean {
  return before?.bootId !== undefined && after.bootId !== undefined && before.bootId !== after.bootId
}

function boardDocuments(
  state: DeviceState,
  link: ConnectionState,
  current: DraftStoreState
): Partial<DraftStoreState> {
  const session = state.status === 'connected' ? state.session : undefined
  if (!session) {
    return {
      activeConfiguration: undefined,
      lastActiveConfiguration: current.activeConfiguration ?? current.lastActiveConfiguration,
      runningConfiguration: undefined,
      rebootRequired: false
    }
  }
  const activeConfiguration = session.configuration
  const sameActiveConfiguration =
    link.status === 'connected' &&
    link.session?.info.boardId === session.info.boardId &&
    sameGenerations(link.session.info, session.info) &&
    configurationsEqual(current.activeConfiguration, activeConfiguration)
  if (sameActiveConfiguration && restartedBehind(link.session?.info, session.info)) {
    return {
      runningConfiguration: activeConfiguration,
      rebootRequired: session.fontAssets?.rebootRequired ?? false
    }
  }
  if (sameActiveConfiguration) {
    return {
      rebootRequired: current.rebootRequired || (session.fontAssets?.rebootRequired ?? false)
    }
  }
  const freshConnection = link.status !== 'connected'
  return {
    activeConfiguration,
    ...(freshConnection ? { runningConfiguration: activeConfiguration } : {}),
    ...(current.hasLocalDraft || session.newerDocuments.length > 0
      ? {}
      : adoptedDraft(current, adopt(activeConfiguration), activeConfiguration)),
    rebootRequired: session.fontAssets?.rebootRequired ?? false
  }
}

function linkOf(state: DeviceState, link: ConnectionState): Partial<ConnectionState> {
  const change = {
    status: state.status,
    connection: state.connection,
    scan: state.scan,
    error: state.error,
    activity: state.activity,
    board: state.board
  }
  if (state.status !== 'connected' || !state.session) {
    return {
      ...change,
      session: undefined,
      heldSession: boardReturns(state.activity) ? (link.session ?? link.heldSession) : undefined
    }
  }
  return {
    ...change,
    session: state.session,
    opened: true,
    connectionRevision: link.connectionRevision + (link.status === 'connected' ? 0 : 1)
  }
}

export function showBoardOf({ board, session }: DeviceState): boolean {
  const model = session?.info.boardId ?? boardModel(board)
  if (!showWorkOf(board, model)) return false
  useConnectionStore.setState({
    board,
    offlineBoard: model,
    opened: false,
    status: 'disconnected',
    session: undefined,
    heldSession: undefined
  })
  return true
}

export function applyDeviceState(state: DeviceState): void {
  if (state.board !== useConnectionStore.getState().board) showBoardOf(state)
  const link = useConnectionStore.getState()
  useDraftStore.setState(boardDocuments(state, link, useDraftStore.getState()))
  useConnectionStore.setState(linkOf(state, link))
}

export function reloadDraftFromBoard(session: DeviceSession): void {
  useDraftStore.getState().reloadDraft(session)
  useConnectionStore.setState({ session })
}
