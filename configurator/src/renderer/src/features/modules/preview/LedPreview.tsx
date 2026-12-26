import { useEffect, useMemo, useState } from 'react'
import { MousePointerClick } from 'lucide-react'

import {
  composeOutput,
  newComposerState,
  type ComposeInput,
  type ComposerState,
  type Composition
} from '@shared/led-compose'
import { paintOutput } from '@shared/led-paint'
import { newRuleState, type LedRuleState } from '@shared/led-colors'
import { isMatrix } from '@shared/led-render'
import { gateRules, groupOf } from '@shared/led-rules'
import type { HardwareDeviceConfiguration, LedGroup, RgbColor } from '@shared/configuration-schema'
import { readLiveValue, telemetryIsLive, useLiveRevision } from '@/features/telemetry/live-telemetry'
import { t } from '@shared/ui-text'
import { playedLayersOf, type PlayedLayer } from './board-preview'
import { DeviceCard } from '../DeviceCard'
import { coverageOf, unionOf } from '../layers/layer-lamps'
import { layerName } from '../layers/layer-name'
import { LampMap, type LampMark } from './LampMap'
import { useModulesStore, type PreviewTarget, type WiringTarget } from '../modules-store'
import { useShownProfile } from '../profiles/profile-view'
import { holdsLamp } from './lamp-run'
import { hoverText, pickingHint, shownText } from './preview-hint'
import { PreviewState } from './preview-status'
import { liveReading, liveShown, previewDrive, previewNote } from './preview-values'
import { Simulator } from './Simulator'
import { simulatedInput, simulatorControls } from './simulator-controls'
import { followsSimHub, useSimulatorStore, type TelemetryState } from './simulator-store'
import { useLampPicking } from './use-lamp-picking'
import { useBoardSimulation } from './board-simulation'
import { useConnectionStore } from '@/features/device/connection-store'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { useOwnFields } from '@/features/own-fields/own-entries'

const PREVIEW_SLOT =
  'sticky top-0 z-10 max-h-[40vh] overflow-auto bg-background @[760px]:static @[760px]:max-h-none @[760px]:overflow-visible'
const SWEEP_MS = 4000
const SHOWN_BRIGHTNESS = 255
const TICK_MS = 33

function useElapsed(): number {
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    const started = performance.now()
    let frame = 0
    let shown = -TICK_MS
    const step = (time: number): void => {
      const since = time - started
      if (since - shown >= TICK_MS) {
        shown = since
        setElapsed(since)
      }
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [])
  return elapsed
}

interface Composer {
  device?: HardwareDeviceConfiguration
  groups?: readonly LedGroup[]
  state: ComposerState
}

function composeFor(
  composer: Composer,
  device: HardwareDeviceConfiguration,
  input: ComposeInput
): Composition {
  if (composer.device !== device || composer.groups !== input.groups) {
    composer.device = device
    composer.groups = input.groups
    composer.state = newComposerState()
  }
  return composeOutput({ ...device, brightness: SHOWN_BRIGHTNESS }, input, composer.state)
}

function telemetryState(
  device: HardwareDeviceConfiguration,
  groups: readonly LedGroup[] | undefined
): TelemetryState {
  if (!telemetryIsLive()) return 'none'
  const telling = (binding: string | undefined): boolean => {
    const value = readLiveValue(binding)
    return value.available && (value.type !== 'boolean' || value.number !== 0)
  }
  const flowing = (device.effects ?? []).some((layer) =>
    [
      layer.source,
      layer.condition_source,
      ...gateRules(layer),
      ...(groupOf(groups, layer)?.conditions ?? [])
    ].some((watched) => telling(watched?.binding))
  )
  return flowing ? 'game' : 'idle'
}

function playedFrame(
  device: HardwareDeviceConfiguration,
  played: readonly PlayedLayer[],
  elapsed: number,
  states: readonly LedRuleState[]
): RgbColor[] {
  const layers = played.map(({ layer }) => layer)
  const drives = layers.map((layer) => previewDrive(layer, elapsed))
  return paintOutput(
    { ...device, brightness: SHOWN_BRIGHTNESS, effects: layers },
    {
      value: (elapsed % SWEEP_MS) / SWEEP_MS,
      elapsedMs: elapsed,
      valueText: drives.map(({ valueText }) => valueText),
      watched: drives.map(({ watched }) => watched),
      present: drives.map(({ present }) => present),
      values: drives.map(({ value }) => value),
      states
    }
  )
}

export function LedPreview({
  index,
  device
}: {
  index: number
  device: HardwareDeviceConfiguration
}): React.JSX.Element {
  const preview = useModulesStore((state) => state.preview)
  const played = playedLayersOf(
    device,
    preview.filter((entry) => entry.output === index)
  )

  return (
    <LivePreview
      key={`${index}:${played.length}`}
      output={index}
      device={device}
      played={played}
    />
  )
}

function LivePreview({
  output,
  device,
  played
}: {
  output: number
  device: HardwareDeviceConfiguration
  played: readonly PlayedLayer[]
}): React.JSX.Element {
  useLiveRevision()
  const elapsed = useElapsed()
  const groups = useDraftStore((state) => state.draft?.led_groups)
  const profile = useShownProfile()
  const telemetry = telemetryState(device, groups)
  const source = useSimulatorStore((state) => state.source)
  const values = useSimulatorStore((state) => state.values)
  const sweeping = useSimulatorStore((state) => state.sweeping)
  const idle = useSimulatorStore((state) => state.idle)
  const deviceView = useModulesStore((state) => state.deviceView)
  const effect = useModulesStore((state) => state.effect)
  const picked = useModulesStore((state) => state.picked)
  const following = followsSimHub(source, telemetry)
  const onBoard = useSimulatorStore((state) => state.onBoard)
  const connected = useConnectionStore((state) => state.status === 'connected' && state.session !== undefined)
  const fields = useOwnFields()
  const controls = useMemo(() => simulatorControls(device, groups, fields), [device, groups, fields])
  useBoardSimulation(controls, profile, onBoard && connected && !following && played.length === 0)
  const coverage = useMemo(() => coverageOf(device), [device])
  const [composer] = useState<Composer>(() => ({ state: newComposerState() }))
  const [ruleStates] = useState<LedRuleState[]>(() => played.map(() => newRuleState()))

  let frame: RgbColor[]
  let order: readonly number[] = []
  if (played.length > 0) {
    frame = playedFrame(device, played, elapsed, ruleStates)
  } else {
    const input = following
      ? { read: liveReading, shown: (device.effects ?? []).map(liveShown) }
      : simulatedInput(device, controls, values, sweeping, elapsed)
    const composition = composeFor(composer, device, {
      nowMs: elapsed,
      idle: following ? false : idle,
      groups,
      profile,
      ...input
    })
    frame = composition.frame
    order = composition.order
  }

  const pickMode = useModulesStore((state) => state.pickMode)
  const editing = pickMode && deviceView === 'layers' && played.length === 0
  const picking = useLampPicking({ output, device, coverage, order, editing })
  const chosen = useMemo(
    () => unionOf(picked.map((index) => coverage[index] ?? new Set<number>())),
    [coverage, picked]
  )
  const mark = (lamp: number): LampMark => {
    if (picking.pending) return holdsLamp(picking.pending, lamp) ? 'pending' : 'none'
    return chosen.has(lamp) ? 'selected' : 'none'
  }

  const testing = useModulesStore((state) =>
    state.preview.filter(isWiringTest).find((entry) => entry.output === output)
  )
  const shown = testing ? describeTest(device, testing.test) : describe(played)
  const setPickMode = useModulesStore((state) => state.setPickMode)
  const canPick = deviceView === 'layers' && played.length === 0 && effect >= 0
  const pickSlot = canPick ? 'flex' : deviceView === 'layers' ? 'invisible flex' : 'hidden'
  const hint =
    picking.hover !== null
      ? hoverText(device, coverage, order, picking.hover)
      : picking.shown?.effect === effect && !editing
        ? shownText(device, effect)
        : pickingHint(device, editing, effect)
  const refused = useModulesStore((state) => state.previewError !== undefined)
  const line = testing && !refused ? shown : played.length > 0 ? null : hint

  return (
    <>
      <div data-lamp-card className={PREVIEW_SLOT}>
        <DeviceCard index={output} device={device}>
          <LampMap
            device={device}
            frame={frame}
            mark={mark}
            onLampDown={picking.onLampDown}
            onLampEnter={picking.onLampEnter}
            onLampActivate={picking.onLampActivate}
            onLeave={picking.onLeave}
          />
          <div className="flex h-8 items-center gap-2">
            <div role="status" className="min-w-0 flex-1 text-[11px] leading-4 text-muted-foreground">
              {line === null ? (
                <>
                  <span className="block truncate" title={shown}>{shown}</span>
                  <PreviewState />
                </>
              ) : (
                <span className="line-clamp-2" title={line}>{line}</span>
              )}
            </div>
            <button
              type="button"
              aria-pressed={pickMode}
              disabled={!canPick}
              className={`${pickSlot} h-7 flex-none items-center gap-1.5 rounded-md border px-2 text-xs ${pickMode ? 'border-sky-500/50! bg-sky-500/20 text-sky-200' : 'hover:bg-white/5'}`}
              title={t('modules.ledPreview.pickLampsHelp')}
              onClick={() => setPickMode(!pickMode)}
            >
              <MousePointerClick aria-hidden="true" className="size-3.5" />
              {t('modules.ledPreview.pickLamps')}
            </button>
          </div>
        </DeviceCard>
      </div>
      <div
        className={played.length > 0 ? 'pointer-events-none opacity-40' : undefined}
        inert={played.length > 0}
      >
        <Simulator device={device} controls={controls} telemetry={telemetry} nowMs={elapsed} />
      </div>
    </>
  )
}

function isWiringTest(entry: PreviewTarget): entry is WiringTarget {
  return entry.kind === 'wiring'
}

function describeTest(device: HardwareDeviceConfiguration, test: WiringTarget['test']): string {
  if (test === 'all') return t('modules.wiringTest.allPattern')
  return isMatrix(device)
    ? t('modules.wiringTest.matrixPattern')
    : t('modules.wiringTest.stripPattern')
}

function nameOf({ target, layer }: PlayedLayer): string {
  return target.kind === 'sprite'
    ? t('modules.ledPreview.pictureSprite', { sprite: target.sprite ?? '' })
    : layerName(layer, target.effect)
}

function describe(played: readonly PlayedLayer[]): string {
  const first = played[0]
  if (first && played.length === 1) {
    return t('modules.ledPreview.nameOnItsOwnOver', {
      name: nameOf(first),
      note: previewNote(first.layer)
    })
  }
  return t('modules.ledPreview.namesTogetherOverAndOver', { names: played.map(nameOf).join(', ') })
}
