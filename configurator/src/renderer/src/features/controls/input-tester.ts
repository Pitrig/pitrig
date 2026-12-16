import { useEffect } from 'react'
import { create } from 'zustand'

import type { InputButton, InputSource } from '@shared/configuration-schema'
import type { PluginInput } from '@shared/telemetry-bridge'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { telemetryBridge } from '@/features/telemetry/bridge-store'
import { isOwnKeyPress } from './board-keys'

const HIT_MS = 300

export interface InputCapture {
  key: string
  take: (input: string) => void
}

interface InputTesterState {
  latest: PluginInput | undefined
  lastInput: { name: string; down: boolean } | undefined
  hits: Readonly<Record<string, number>>
  actionHits: Readonly<Record<number, number>>
  capture: InputCapture | undefined
  watchers: number
  tick: number
}

export const useInputTester = create<InputTesterState>(() => ({
  latest: undefined,
  lastInput: undefined,
  hits: {},
  actionHits: {},
  capture: undefined,
  watchers: 0,
  tick: 0
}))

export function armCapture(capture: InputCapture | undefined): void {
  useInputTester.setState({ capture })
}

export function useInputTesterFeed(onPress: (input: string) => void): void {
  useEffect(() => {
    useInputTester.setState((state) => ({ watchers: state.watchers + 1 }))
    const unsubscribe = telemetryBridge().onInput((input) => receive(input, onPress))
    return () => {
      unsubscribe()
      useInputTester.setState((state) => ({ watchers: state.watchers - 1, capture: undefined }))
    }
  }, [onPress])
}

function receive(input: PluginInput, onPress: (input: string) => void): void {
  const now = performance.now()
  const state = useInputTester.getState()
  const next: Partial<InputTesterState> = { latest: input }
  if (input.input !== undefined && input.down !== undefined) {
    next.lastInput = { name: input.input, down: input.down }
    if (input.down) next.hits = { ...state.hits, [input.input]: now }
  }
  if (input.action !== undefined && input.down) {
    next.actionHits = { ...state.actionHits, [input.action]: now }
  }
  const pressed =
    input.input !== undefined && input.down && !isOwnKeyPress(useDraftStore.getState().draft, input.input)
      ? input.input
      : undefined
  const capture = pressed !== undefined ? state.capture : undefined
  if (capture) next.capture = undefined
  useInputTester.setState(next)
  if (pressed !== undefined) {
    if (capture) capture.take(pressed)
    else onPress(pressed)
  }
  window.setTimeout(() => useInputTester.setState((current) => ({ tick: current.tick + 1 })), HIT_MS)
}

function recent(at: number | undefined): boolean {
  return at !== undefined && performance.now() - at < HIT_MS
}

function held(state: InputTesterState, id: string | undefined): boolean {
  if (!id) return false
  return (state.latest?.pressed.includes(id) ?? false) || recent(state.hits[id])
}

export function buttonLit(state: InputTesterState, index: number, button: InputButton | undefined): boolean {
  if (((state.latest?.actions ?? 0) >>> index) & 1) return true
  if (recent(state.actionHits[index + 1])) return true
  return (button?.sources ?? []).some((source) => held(state, source.id))
}

export function inputLit(state: InputTesterState, id: string | undefined): boolean {
  return held(state, id)
}

export function selectedPosition(state: InputTesterState, positions: readonly InputSource[]): number {
  let selected = -1
  let latest = Number.NEGATIVE_INFINITY
  for (const [index, position] of positions.entries()) {
    const at = position.id ? state.hits[position.id] : undefined
    if (at !== undefined && at > latest) {
      latest = at
      selected = index
    }
  }
  return selected
}
