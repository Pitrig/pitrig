import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import { MAXIMUM_LED_PARTS, type HardwareDeviceConfiguration } from '@shared/configuration-schema'
import { partsFromLamps } from '@shared/led-parts'
import { lampsOf } from '@shared/led-render'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { applyParts } from '../effects/lamp-parts'
import { announceLamps } from './lamp-notice'
import { runOf, withRun, type LampRun } from './lamp-run'
import { updateEffects } from '../layers/layer-commands'
import { lampsOfLayer, paintedOf, panelPixelOf } from '../layers/layer-lamps'
import { useModulesStore } from '../modules-store'
import { withPanelPixel } from '../effects/panel-pixels'

interface Drag {
  anchor: number
  current: number
  adding: boolean
}

interface ShownLamp {
  lamp: number
  effect: number
}

interface LampPicking {
  hover: number | null
  shown: ShownLamp | null
  pending: LampRun | null
  onLampDown: (lamp: number, event: React.PointerEvent) => void
  onLampActivate: (lamp: number) => void
  onLampEnter: (lamp: number) => void
  onLeave: () => void
}

function topLayerAt(
  lamp: number,
  order: readonly number[],
  painted: readonly ReadonlySet<number>[]
): number {
  for (let at = order.length - 1; at >= 0; --at) {
    const index = order[at] as number
    if (painted[index]?.has(lamp)) return index
  }
  for (let index = painted.length - 1; index >= 0; --index) {
    if (painted[index]?.has(lamp)) return index
  }
  return -1
}

export function useLampPicking({
  output,
  device,
  coverage,
  order,
  editing
}: {
  output: number
  device: HardwareDeviceConfiguration
  coverage: readonly ReadonlySet<number>[]
  order: readonly number[]
  editing: boolean
}): LampPicking {
  const [hover, setHover] = useState<number | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [stroke, setStroke] = useState<boolean | null>(null)
  const [shown, setShown] = useState<ShownLamp | null>(null)
  const painting = useRef<boolean | null>(null)
  const painted = useRef<Set<number>>(new Set())
  const latest = useRef({ output, device, coverage, order, editing, drag })
  useLayoutEffect(() => {
    latest.current = { output, device, coverage, order, editing, drag }
  })

  const assignLayers = useCallback((run: LampRun, adding: boolean): void => {
    const { output: target, device: current } = latest.current
    const picked = useModulesStore.getState().picked
    let touched = false
    updateEffects(target, picked, (effect) => {
      const chosen = withRun(lampsOfLayer(current, effect), run, adding)
      if (chosen.size === 0) return
      const parts = partsFromLamps(chosen, effect.parts ?? [])
      if (parts.length > MAXIMUM_LED_PARTS) return
      applyParts(effect, parts, lampsOf(current))
      touched = true
    })
    if (!touched) return
    const lamps = Array.from({ length: run.last - run.first + 1 }, (_, at) => run.first + at)
    announceLamps(current, picked, lamps, adding)
  }, [])

  const paintPixel = useCallback((lamp: number, on: boolean): void => {
    const { output: target, device: current } = latest.current
    const pixel = panelPixelOf(current, lamp)
    if (pixel === undefined) return
    painted.current.add(lamp)
    updateEffects(target, useModulesStore.getState().picked, (effect) =>
      withPanelPixel(effect, current, pixel, on)
    )
  }, [])

  const endStroke = useCallback((adding: boolean): void => {
    const lamps = [...painted.current].sort((first, second) => first - second)
    painted.current = new Set()
    useDraftStore.getState().endEdit()
    announceLamps(latest.current.device, useModulesStore.getState().picked, lamps, adding)
  }, [])

  const pickTop = useCallback((lamp: number): void => {
    const { device: current, coverage: covered, order: top } = latest.current
    const effect = topLayerAt(lamp, top, paintedOf(current, covered))
    useModulesStore.getState().selectEffect(effect)
    setShown(effect >= 0 ? { lamp, effect } : null)
  }, [])

  const stateOf = useCallback((lamp: number) => {
    const { device: current, editing: armed, coverage: covered } = latest.current
    const store = useModulesStore.getState()
    const strip = current.type === 'rgb_strip'
    const primary = (current.effects ?? [])[store.effect]
    if (!armed || !primary || store.picked.length === 0) return { kind: 'show' as const, adding: false }
    const adding = !(covered[store.effect]?.has(lamp) ?? false)
    return { kind: strip ? ('strip' as const) : ('pixel' as const), adding }
  }, [])

  const onLampActivate = useCallback(
    (lamp: number): void => {
      const state = stateOf(lamp)
      const run = { first: lamp, last: lamp }
      if (state.kind === 'strip') assignLayers(run, state.adding)
      else if (state.kind === 'pixel') {
        useDraftStore.getState().beginEdit()
        paintPixel(lamp, state.adding)
        endStroke(state.adding)
      } else pickTop(lamp)
    },
    [assignLayers, endStroke, paintPixel, pickTop, stateOf]
  )

  const onLampDown = useCallback(
    (lamp: number, event: React.PointerEvent): void => {
      if (event.button !== 0) return
      if (event.altKey) {
        pickTop(lamp)
        return
      }
      const state = stateOf(lamp)
      if (state.kind === 'show') {
        pickTop(lamp)
        return
      }
      event.preventDefault()
      if (state.kind === 'pixel') {
        if (painting.current !== null) return
        useDraftStore.getState().beginEdit()
        painting.current = state.adding
        setStroke(state.adding)
        paintPixel(lamp, state.adding)
        return
      }
      setDrag({ anchor: lamp, current: lamp, adding: state.adding })
    },
    [paintPixel, pickTop, stateOf]
  )

  const onLampEnter = useCallback(
    (lamp: number): void => {
      setHover(lamp)
      setDrag((current) => (current ? { ...current, current: lamp } : current))
      if (painting.current !== null) paintPixel(lamp, painting.current)
    },
    [paintPixel]
  )

  const onLeave = useCallback((): void => setHover(null), [])

  useEffect(
    () => () => {
      if (painting.current === null) return
      painting.current = null
      useDraftStore.getState().endEdit()
    },
    []
  )

  useEffect(() => {
    if (!drag && stroke === null) return undefined
    const finish = (): void => {
      const done = latest.current.drag
      setDrag(null)
      if (done) assignLayers(runOf(done.anchor, done.current), done.adding)
      if (painting.current !== null) {
        const adding = painting.current
        painting.current = null
        setStroke(null)
        endStroke(adding)
      }
    }
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
    return () => {
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
    }
  }, [assignLayers, drag, endStroke, stroke])

  return {
    hover,
    shown,
    pending: drag ? runOf(drag.anchor, drag.current) : null,
    onLampDown,
    onLampActivate,
    onLampEnter,
    onLeave
  }
}
