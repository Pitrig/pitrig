import { useEffect, useMemo, useState } from 'react'
import { create } from 'zustand'

import { telemetryBindings } from '@shared/telemetry-bindings'
import {
  MAXIMUM_CONTROL_BINDINGS,
  MAXIMUM_INPUT_BUTTONS,
  type InputsConfiguration
} from '@shared/configuration-schema'
import type { DeviceConfiguration } from '@shared/device'
import { BUTTON_TEXT_LIMIT, type ButtonAction, type ProfileTable } from '@shared/telemetry-bridge'
import { describeBindings } from '@/features/controls/action-rows'
import { blocksOf } from '@/features/controls/blocks'
import { useInputTester } from '@/features/controls/input-tester'
import { useConnectionStore } from '@/features/device/connection-store'
import { useDraftStore } from '@/features/device/draft/draft-store'
import {
  ownInterestOf,
  setSentAs,
  useOwnWatch,
  type OwnInterest
} from '@/features/own-fields/own-watch'
import { telemetryBridge } from './bridge-store'

const CONTROLS_TEXT_DELAY_MS = 300
const NO_CONTROLS_TEXT = JSON.stringify({ does: [], turns: null })

const useCatalogWatchers = create<{ count: number }>(() => ({ count: 0 }))

function bindingKey(bindings: string[]): string {
  return [...bindings].sort().join(',')
}

function bindingList(key: string): string[] {
  return key.length === 0 ? [] : key.split(',')
}

function controlsTextOf(draft: DeviceConfiguration | undefined): string {
  const controls = draft?.dashboard?.controls
  const slot = controls?.switch?.slot ?? ''
  if (!controls?.bindings?.length && !slot) return NO_CONTROLS_TEXT
  const does = describeBindings(draft)
    .filter(({ button }) => Number.isInteger(button) && button >= 1 && button <= MAXIMUM_INPUT_BUTTONS)
    .slice(0, MAXIMUM_CONTROL_BINDINGS)
    .map(({ button, text }): ButtonAction => ({ button, text: text.slice(0, BUTTON_TEXT_LIMIT) }))
  const turned = slot ? blocksOf(draft).find((block) => block.id === slot) : undefined
  return JSON.stringify({ does, turns: turned?.name.slice(0, BUTTON_TEXT_LIMIT) ?? null })
}

function profileTableOf(shown: DeviceConfiguration | undefined): ProfileTable | null {
  const settings = shown?.led_profiles
  return settings ? { fallback: settings.fallback, choices: settings.choices } : null
}

function useControlsText(draft: DeviceConfiguration | undefined): string {
  const [text, setText] = useState(NO_CONTROLS_TEXT)
  useEffect(() => {
    const timer = setTimeout(() => setText(controlsTextOf(draft)), CONTROLS_TEXT_DELAY_MS)
    return () => clearTimeout(timer)
  }, [draft])
  return text
}

export function useCatalogInterest(): void {
  useEffect(() => {
    useCatalogWatchers.setState((state) => ({ count: state.count + 1 }))
    return () => useCatalogWatchers.setState((state) => ({ count: state.count - 1 }))
  }, [])
}

export function useTelemetryInterest(): void {
  const draft = useDraftStore((state) => state.draft)
  const running = useDraftStore((state) => state.runningConfiguration)
  const newer = useConnectionStore((state) => (state.session?.newerDocuments.length ?? 0) > 0)
  const isConnected = useConnectionStore((state) => state.session !== undefined)
  const unreadModules = useConnectionStore(
    (state) => state.session?.newerDocuments.includes('modules') ?? false
  )
  const all = useCatalogWatchers((state) => state.count > 0)
  const inputs = useInputTester((state) => state.watchers > 0)
  const draftKey = useMemo(() => bindingKey(telemetryBindings(draft)), [draft])
  const runningKey = useMemo(() => bindingKey(telemetryBindings(running)), [running])
  const isRunningKnown = running !== undefined
  const handedKey = useMemo(() => {
    const names = isRunningKnown ? [...bindingList(runningKey), ...bindingList(draftKey)] : []
    return bindingKey([...new Set(names)])
  }, [draftKey, isRunningKnown, runningKey])
  const controlsText = useControlsText(draft)
  const wiringKey = useMemo(() => (draft ? JSON.stringify(draft.inputs ?? {}) : ''), [draft])
  const shown = running ?? draft
  const profilesKey = useMemo(() => JSON.stringify(profileTableOf(shown)), [shown])
  const watch = useOwnWatch()
  const drafted = draft?.own_fields
  const held = running?.own_fields
  const isUnknown = isConnected && (unreadModules || !isRunningKnown)
  const ownKey = useMemo(() => {
    const ours = { fields: drafted, reads: bindingList(draftKey) }
    const theirs = { fields: held, reads: bindingList(runningKey) }
    return JSON.stringify(ownInterestOf(ours, isUnknown ? undefined : theirs, watch))
  }, [drafted, draftKey, held, runningKey, isUnknown, watch])

  useEffect(() => {
    const described = JSON.parse(controlsText) as { does: ButtonAction[]; turns: string | null }
    const { own, bindings, find, sentAs } = JSON.parse(ownKey) as OwnInterest
    const names = new Map(sentAs)
    setSentAs(names)
    void telemetryBridge().setInterest({
      running: newer ? null : bindingList(handedKey),
      draft: [...bindingList(draftKey).map((name) => names.get(name) ?? name), ...bindings],
      all,
      inputs,
      wiring: wiringKey ? (JSON.parse(wiringKey) as InputsConfiguration) : null,
      does: described.does,
      turns: described.turns,
      profiles: JSON.parse(profilesKey) as ProfileTable | null,
      own,
      find
    })
  }, [draftKey, handedKey, all, inputs, wiringKey, newer, controlsText, profilesKey, ownKey])
}
