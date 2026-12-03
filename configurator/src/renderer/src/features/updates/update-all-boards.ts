import { boardBehind, releaseDropsLink } from '@shared/app-updates'
import { boardName } from '@shared/board-names'
import { t } from '@shared/ui-text'
import { useBoardUpdateStore } from '@/features/firmware-update/board-update-store'
import { updateBoardFromRelease, useUpdateStore } from './update-store'
import { gameProblem } from './update-all-game'
import type { StepResult } from './update-all-steps'

interface BoardPort {
  portId: string
  baudRate: number
}

export async function updateBoardsStep(): Promise<StepResult> {
  const state = await window.pitrig.getDeviceState()
  const first = state.connection
  if (!state.session || !first) return updateFound()
  const results = [await updateConnected()]
  if (await otherPorts(first.path)) {
    await window.pitrig.disconnectDevice()
    const others = await updateFound(first.path)
    if (others.message !== t('updates.all.noBoard')) results.push(others)
    const problem = await connect(first)
    if (problem !== undefined) results.push({ state: 'failed', message: problem })
  }
  return combined(results)
}

async function updateFound(except?: string): Promise<StepResult> {
  const missing: StepResult = { state: 'skipped', message: t('updates.all.noBoard') }
  const found = await window.pitrig.autoConnectDevice()
  if (found.ok) return found.value.connection?.path === except ? missing : updateConnected()
  const { code, message } = found.error
  const choices = await boardsExcept(found.error.boards ?? [], except)
  if (choices.length === 0) {
    const none = found.error.boards !== undefined || code === 'no_device' || code === 'no_port'
    return none ? missing : { state: 'failed', message }
  }
  const results: StepResult[] = []
  for (const choice of choices) results.push(await updateAt(choice))
  return combined(results)
}

async function boardsExcept(boards: readonly BoardPort[], path?: string): Promise<BoardPort[]> {
  const listed = await window.pitrig.listSerialPorts()
  const skipped = listed.ok ? listed.value.find((port) => port.path === path)?.id : undefined
  return boards.filter((board) => board.portId !== skipped)
}

async function otherPorts(path: string): Promise<boolean> {
  const listed = await window.pitrig.listSerialPorts()
  return listed.ok && listed.value.some((port) => port.vendorId !== undefined && port.path !== path)
}

async function updateAt(port: BoardPort): Promise<StepResult> {
  const problem = await connect(port)
  return problem === undefined ? updateConnected() : { state: 'failed', message: problem }
}

async function connect({ portId, baudRate }: BoardPort): Promise<string | undefined> {
  const state = await window.pitrig.getDeviceState()
  if (state.connection?.portId === portId && state.session) return undefined
  if (state.connection) await window.pitrig.disconnectDevice()
  const result = await window.pitrig.connectDevice({ portId, baudRate })
  return result.ok ? undefined : result.error.message
}

async function updateConnected(): Promise<StepResult> {
  const { session, connection } = await window.pitrig.getDeviceState()
  const released = useUpdateStore.getState().status?.releasedFirmware
  if (!session || released === undefined) return { state: 'skipped', message: t('updates.all.noBoard') }
  const board = boardName(session.info.boardId)
  if (session.newerDocuments.length > 0) {
    return { state: 'failed', message: t('updates.all.newerSettings', { board }) }
  }
  if (releaseDropsLink(session, connection)) {
    return { state: 'skipped', message: t('updates.all.customBuild', { board }) }
  }
  if (!session.firmware?.storageAvailable) {
    return { state: 'failed', message: t('updates.all.cannotUpdateItself', { board }) }
  }
  if (!boardBehind(session, released)) {
    return Object.values(session.info.documents).some(({ outcome }) => outcome === 'unsupported_schema')
      ? { state: 'failed', message: t('updates.all.settingsUnread', { board }) }
      : { state: 'done', message: t('updates.all.boardRuns', { board, version: session.info.firmwareVersion }) }
  }
  if (!useUpdateStore.getState().status?.enabled) {
    return { state: 'skipped', message: t('updates.all.notOffered') }
  }
  const problem = await gameProblem()
  if (problem !== undefined) return { state: 'failed', message: problem }
  useBoardUpdateStore.setState({ outcome: undefined })
  await updateBoardFromRelease(gameProblem)
  const refused = useUpdateStore.getState().feedback
  const outcome = useBoardUpdateStore.getState().outcome
  if (outcome) {
    return { state: outcome.kind === 'success' ? 'done' : 'failed', message: outcome.message }
  }
  return { state: 'failed', message: refused?.message ?? t('updates.all.boardNotUpdated', { board }) }
}

function combined(results: readonly StepResult[]): StepResult {
  const message = results.flatMap((result) => (result.message ? [result.message] : [])).join('\n')
  const states = results.map((result) => result.state)
  const state = states.includes('failed') ? 'failed' : states.includes('done') ? 'done' : 'skipped'
  return { state, message }
}
