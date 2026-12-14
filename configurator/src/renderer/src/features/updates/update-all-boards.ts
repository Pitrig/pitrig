import { boardBehind, releaseDropsLink } from '@shared/app-updates'
import { boardName } from '@shared/board-names'
import type { DeviceConnection, DeviceSession, DeviceState } from '@shared/device'
import { t } from '@shared/ui-text'
import { useBoardUpdateStore } from '@/features/firmware-update/board-update-store'
import { updateBoardFromRelease, useUpdateStore } from './update-store'
import { operationErrorMessage } from '@/features/device/bridge-errors'
import { gameProblem } from './update-all-game'
import { askBoard, askPort } from './update-all-ask'
import { suggestedPort, updatePorts } from './update-all-ports'
import type { StepResult } from './update-all-steps'

type BoardResult = StepResult | 'other'

export async function updateBoardsStep(): Promise<StepResult> {
  const first = (await window.pitrig.getDeviceState()).connection
  const results: StepResult[] = []
  try {
    await updateChosen(results)
  } catch (error) {
    results.push({ state: 'failed', message: operationErrorMessage(error) })
  }
  const problem = await putBack(first)
  if (problem !== undefined) results.push({ state: 'failed', message: problem })
  return results.length > 0 ? combined(results) : { state: 'skipped', message: t('updates.all.boardSkipped') }
}

async function putBack(first: DeviceConnection | undefined): Promise<string | undefined> {
  const state = await window.pitrig.getDeviceState()
  if (first === undefined) {
    if (state.status !== 'disconnected') await window.pitrig.disconnectDevice()
    return undefined
  }
  if (state.session && state.connection?.path === first.path) return undefined
  const listed = await window.pitrig.listSerialPorts()
  const port = listed.ok ? listed.value.find(({ path }) => path === first.path) : undefined
  return port ? connect(port.id, first.displayName, [first.baudRate]) : undefined
}

async function updateChosen(results: StepResult[]): Promise<void> {
  const tried = new Set<string>()
  let asked = false
  let problem: string | undefined
  for (;;) {
    const ports = await updatePorts(tried)
    const another = results.length > 0
    if (another && !ports.some((port) => port.likely)) return
    if (ports.length === 0 && !asked) {
      results.push({ state: 'skipped', message: t('updates.all.noBoard') })
      return
    }
    asked = true
    const answer = await askPort({ ports, suggested: suggestedPort(ports), problem, another })
    problem = undefined
    if (answer.kind === 'skip') return
    const port = ports.find(({ portId }) => answer.kind === 'use' && portId === answer.portId)
    if (!port) continue
    problem = (await gameProblem()) ?? (await connect(port.portId, port.displayName, port.rates))
    if (problem !== undefined) continue
    const result = await updateConnected()
    if (result === 'other') continue
    results.push(result)
    if (result.state === 'failed') return
    tried.add(port.path)
  }
}

async function connect(
  portId: string,
  displayName: string,
  rates: readonly number[]
): Promise<string | undefined> {
  const state = await window.pitrig.getDeviceState()
  if (state.connection?.portId === portId && state.session) return undefined
  if (state.status !== 'disconnected') await window.pitrig.disconnectDevice()
  for (const baudRate of rates) {
    const result = await window.pitrig.connectDevice({ portId, baudRate })
    if (result.ok) return undefined
    await window.pitrig.disconnectDevice()
    if (result.error.code !== 'no_answer') return result.error.message
  }
  return t('updates.all.notPitrig', { port: displayName })
}

function sameBoard(
  current: DeviceState,
  session: DeviceSession,
  connection: DeviceConnection | undefined
): boolean {
  return (
    current.connection?.portId === connection?.portId &&
    current.session?.info.boardId === session.info.boardId &&
    current.session.info.firmwareVersion === session.info.firmwareVersion
  )
}

async function updateConnected(): Promise<BoardResult> {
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
  const answer = await askBoard({
    board,
    port: connection?.displayName ?? '',
    running: session.info.firmwareVersion,
    released
  })
  if (answer === 'other') return 'other'
  const current = await window.pitrig.getDeviceState()
  if (!sameBoard(current, session, connection)) {
    return { state: 'failed', message: t('updates.all.boardNotUpdated', { board }) }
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
