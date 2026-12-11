import { create } from 'zustand'

import { useDeviceStore } from '@/features/device/device-store'
import { guideTargetsOf, rowTitles } from './action-rows'
import { keyOf, type ActionTarget } from './action-targets'
import { hasInput, keysOfInput, positionOfInput } from './assign-model'
import { attach, takeOver, type Problem } from './assignments'
import { boardKeyId } from '@shared/board-keys'
import { armCapture, type InputCapture } from './input-tester'

export interface Clash {
  target: ActionTarget
  input: string
  others: string[]
  position?: number
}

export interface Guide {
  targets: ActionTarget[]
  at: number
}

interface AssignState {
  clash?: Clash
  free?: string
  guide?: Guide
  problem?: Problem
  revealed: string[]
}

const IGNORED_INPUT = /^(keyboard|mouse)/i

export const useAssignStore = create<AssignState>(() => ({ revealed: [] }))

function draftNow(): ReturnType<typeof useDeviceStore.getState>['draft'] {
  return useDeviceStore.getState().draft
}

export function cancel(): void {
  armCapture(undefined)
  useAssignStore.setState({
    clash: undefined,
    free: undefined,
    guide: undefined,
    problem: undefined
  })
}

function listen(target: ActionTarget): void {
  useAssignStore.setState({ clash: undefined, free: undefined, problem: undefined })
  armCapture({ key: keyOf(target), take: (input) => pressed(target, input) })
}

export function arm(target: ActionTarget): void {
  cancel()
  listen(target)
}

export function armOther(capture: InputCapture): void {
  cancel()
  armCapture(capture)
}

function advance(from: number): void {
  const guide = useAssignStore.getState().guide
  if (!guide) return
  const draft = draftNow()
  const at = guide.targets.findIndex(
    (target, index) => index > from && !hasInput(draft, keyOf(target))
  )
  const next = guide.targets[at]
  if (at < 0 || !next) {
    useAssignStore.setState({ guide: undefined })
    return
  }
  useAssignStore.setState({ guide: { ...guide, at } })
  listen(next)
}

function done(): void {
  armCapture(undefined)
  const guide = useAssignStore.getState().guide
  if (guide) advance(guide.at)
}

function fail(problem: Problem): void {
  cancel()
  useAssignStore.setState({ problem })
}

function pressed(target: ActionTarget, input: string): void {
  const draft = draftNow()
  const position = positionOfInput(draft, input)
  const keys = keysOfInput(draft, input)
  if (position === undefined && keys.includes(keyOf(target))) {
    done()
    return
  }
  if (position !== undefined || keys.length > 0) {
    const titles = rowTitles(draft)
    armCapture(undefined)
    useAssignStore.setState({
      clash: {
        target,
        input,
        others: keys.map((key) => titles.get(key) ?? key),
        ...(position !== undefined ? { position } : {})
      }
    })
    return
  }
  const problem = attach(target, input)
  if (problem) fail(problem)
  else done()
}

export function chooseBoardKey(target: ActionTarget, key: number): void {
  armCapture(undefined)
  pressed(target, boardKeyId(key))
}

export function resolveClash(choice: 'replace' | 'both' | 'cancel'): void {
  const { clash, guide } = useAssignStore.getState()
  if (!clash) return
  useAssignStore.setState({ clash: undefined })
  if (choice === 'cancel') {
    if (guide) listen(clash.target)
    return
  }
  const problem =
    choice === 'replace' ? takeOver(clash.target, clash.input) : attach(clash.target, clash.input)
  if (problem) fail(problem)
  else done()
}

export function startGuide(): void {
  cancel()
  useAssignStore.setState({ guide: { targets: guideTargetsOf(draftNow()), at: -1 } })
  advance(-1)
}

export function skip(): void {
  useAssignStore.setState({ clash: undefined })
  done()
}

export function giveFree(target: ActionTarget): void {
  const input = useAssignStore.getState().free
  if (input === undefined) return
  useAssignStore.setState({ free: undefined })
  pressed(target, input)
}

export function hideFree(): void {
  useAssignStore.setState({ free: undefined })
}

export function reveal(key: string): void {
  useAssignStore.setState((state) => ({ revealed: [...state.revealed, key] }))
}

export function notePress(input: string): void {
  const state = useAssignStore.getState()
  const draft = draftNow()
  const does = keysOfInput(draft, input).length > 0 || positionOfInput(draft, input) !== undefined
  if (does) {
    if (state.free !== undefined) useAssignStore.setState({ free: undefined })
    return
  }
  if (IGNORED_INPUT.test(input) || state.clash || state.guide) return
  useAssignStore.setState({ free: input })
}

export function resetAssign(): void {
  cancel()
  useAssignStore.setState({ revealed: [] })
}
