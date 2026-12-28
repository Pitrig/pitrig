import { create } from 'zustand'

import type { UpdateEverythingStart } from '@shared/app-updates'
import { t } from '@shared/ui-text'
import { operationErrorMessage } from '@/features/device/bridge-errors'
import { endBoardPreview } from '@/features/modules/preview/end-board-preview'
import { gameProblem, gameRuns } from './update-all-game'
import { checkForUpdates } from './update-store'
import { UPDATE_ALL_STEPS, type StepResult, type UpdateAllStep } from './update-all-steps'
import { updateAppStep } from './update-all-app'
import { updateBoardsStep } from './update-all-boards'
import { updatePluginStep } from './update-all-plugin'

interface StepView {
  state: 'waiting' | 'running' | StepResult['state']
  message?: string
}

interface UpdateAllStore {
  open: boolean
  running: boolean
  started: boolean
  steps: Record<UpdateAllStep, StepView>
}

const CHECK_LIMIT_MS = 30_000

const RUN: Record<UpdateAllStep, () => Promise<StepResult>> = {
  app: updateAppStep,
  plugin: updatePluginStep,
  board: updateBoardsStep
}

export const useUpdateAllStore = create<UpdateAllStore>(() => fresh(false))

function fresh(open: boolean): UpdateAllStore {
  return {
    open,
    running: false,
    started: false,
    steps: { app: { state: 'waiting' }, plugin: { state: 'waiting' }, board: { state: 'waiting' } }
  }
}

export function closeUpdateAll(): void {
  if (!useUpdateAllStore.getState().running) useUpdateAllStore.setState(fresh(false))
}

export async function runUpdateAll(from: UpdateAllStep = 'app'): Promise<void> {
  if (useUpdateAllStore.getState().running || gameRuns()) return
  void endBoardPreview()
  useUpdateAllStore.setState({ running: true, started: true })
  show(from, { state: 'running' })
  try {
    await Promise.race([checkForUpdates(), new Promise((resolve) => setTimeout(resolve, CHECK_LIMIT_MS))])
    for (const step of UPDATE_ALL_STEPS.slice(UPDATE_ALL_STEPS.indexOf(from))) {
      if (!(await runStep(step))) return
    }
  } finally {
    useUpdateAllStore.setState({ running: false })
  }
}

async function runStep(step: UpdateAllStep): Promise<boolean> {
  show(step, { state: 'running' })
  const result = await attempt(step).catch((error: unknown) => failed(operationErrorMessage(error)))
  if (result.state === 'restarting') {
    show(step, { state: 'running', message: t('updates.all.restarting') })
    return false
  }
  show(step, result)
  return result.state !== 'failed'
}

async function attempt(step: UpdateAllStep): Promise<StepResult> {
  const problem = await gameProblem()
  return problem === undefined ? RUN[step]() : failed(problem)
}

function failed(message: string): StepResult {
  return { state: 'failed', message }
}

function show(step: UpdateAllStep, view: StepView): void {
  useUpdateAllStore.setState((current) => ({ steps: { ...current.steps, [step]: view } }))
}

async function take(): Promise<void> {
  const start: UpdateEverythingStart | undefined = await window.pitrig.takeUpdateEverything()
  if (!start || useUpdateAllStore.getState().running) return
  useUpdateAllStore.setState(fresh(true))
  if (!start.resumed) return
  if (start.installed) {
    await runUpdateAll()
    return
  }
  useUpdateAllStore.setState({ started: true })
  show('app', failed(t('updates.all.appNotInstalled')))
}

export function subscribeToUpdateAll(): () => void {
  void take().catch(() => undefined)
  return window.pitrig.onUpdateEverything(() => void take().catch(() => undefined))
}
