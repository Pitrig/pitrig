import type { LedEffect, RgbColor } from '@shared/configuration-schema'
import type { Scheme } from '../color-schemes'
import { SHIFT_PERCENT, SHIFT_PROGRESS } from '../demo-values'
import {
  BLACK,
  COVER,
  fade,
  mix,
  repaints,
  solid,
  when,
  type LayerRule
} from '../layer-parts'
import type { LayerParts, PanelSize } from '../library-types'
import { maskOf } from '../picture-parts'
import { barRuns, boxOf, runLayer, type BarRun } from './bar-runs'
import { barPictures, tailLevels, type BarShade } from './bar-pictures'
import { inBlocks, stepsOf } from './bar-steps'
import type { RevBar } from './rev-bar'

const MOST_RUNS = 4
export const EARLY = 0.02
export const REST = 0.4
const TRACK_LEVEL = 0.11
const TAIL_STEPS = 4

type Tones = readonly [RgbColor, RgbColor, RgbColor]
type Tone = 0 | 1 | 2
type Steps = readonly (readonly number[])[]

export function rounded(value: number): number {
  return Number(value.toFixed(3))
}

export function onLamps(lamps: readonly number[], { width, height }: PanelSize): LedEffect {
  const chosen = new Set(lamps)
  if (chosen.size === width * height) return {}
  return maskOf(width, height, (x, y) => chosen.has(y * width + x))
}

function fromProgress(value: number): LedEffect {
  return when(SHIFT_PROGRESS, 'at_or_above', value)
}

function barName(index: number, total: number): string {
  return total > 1 ? `Revs ${index + 1}` : 'Revs'
}

type Repaint = [from: number, color: RgbColor, blinkMs?: number]

function atOrAbove([from, color, blinkMs]: Repaint): LayerRule {
  return ['at_or_above', from, color, blinkMs]
}

function repaintedFrom(...list: readonly Repaint[]): LedEffect {
  if (list.length === 0) return {}
  return repaints(SHIFT_PROGRESS, ...list.map(atOrAbove))
}

function trackLayers(
  steps: Steps,
  toneOf: (index: number) => Tone,
  tones: Tones,
  panel: PanelSize
): LedEffect[] {
  return ([0, 1, 2] as const).flatMap((tone) => {
    const lamps = steps.filter((_, index) => toneOf(index) === tone).flat()
    if (lamps.length === 0) return []
    return [solid(`Rev track ${tone + 1}`, fade(tones[tone], TRACK_LEVEL), onLamps(lamps, panel))]
  })
}

function blockLayers(steps: Steps, bar: RevBar, tones: Tones, panel: PanelSize): LedEffect[] {
  const { fill, paint, warn, stop, begin } = bar
  const first = Math.max(begin, 1)
  const starts = [first, Math.max(warn, first), Math.max(stop, warn, first)] as const
  const changes = ([[starts[2], tones[2]], [starts[1], tones[1]]] satisfies Repaint[]).filter(
    ([value]) => value > first
  )
  if (fill === 'beat') {
    return [
      solid(
        'Revs',
        tones[0],
        { blink_ms: 640 },
        onLamps(steps.flat(), panel),
        fromProgress(first),
        repaintedFrom([starts[2], tones[2], 160], [starts[1], tones[1], 320])
      )
    ]
  }
  if (steps.length === 1) {
    const everything = onLamps(steps.flat(), panel)
    return [solid('Revs', tones[0], everything, fromProgress(first), repaintedFrom(...changes))]
  }
  const together = paint === 'together' ? repaintedFrom(...changes) : {}
  const layers = steps.map((lamps, index) => {
    const own = tones[index as Tone]
    const color = paint === 'together' ? tones[0] : own
    const from = starts[index as Tone]
    const name = barName(index, 3)
    const place = onLamps(lamps, panel)
    if (fill === 'drain') {
      return solid(name, color, place, when(SHIFT_PROGRESS, 'below', from), together)
    }
    if (fill === 'dot' || fill === 'tail') {
      const gone = starts.slice(index + 1, steps.length).map((value, later): Repaint => [
        value,
        fill === 'tail' && later === 0 ? fade(own, 0.22) : BLACK
      ])
      return solid(name, own, place, fromProgress(from), repaintedFrom(...gone.reverse()))
    }
    return solid(name, color, place, fromProgress(from), together)
  })
  const track =
    fill === 'track' ? trackLayers(steps, (index) => index as Tone, tones, panel) : []
  return [...track, ...layers]
}

function limiterLayers(
  lamps: readonly number[],
  { flash }: RevBar,
  scheme: Scheme,
  panel: PanelSize
): LedEffect[] {
  const gate = when(SHIFT_PERCENT, 'at_or_above', 100)
  if (flash === 'none') return []
  if (flash === 'all') return [solid('Limiter', scheme.flash, { blink_ms: 150 }, gate)]
  if (flash === 'bar') {
    return [solid('Limiter', scheme.flash, { blink_ms: 150 }, COVER, onLamps(lamps, panel), gate)]
  }
  const box = boxOf(lamps, panel.width)
  const onLeft = (lamp: number): boolean => (lamp % panel.width) * 2 < box.left * 2 + box.width
  const left = lamps.filter(onLeft)
  const right = lamps.filter((lamp) => !onLeft(lamp))
  const blink = { blink_ms: 240 }
  return [
    ...(left.length > 0
      ? [solid('Limiter', scheme.flash, blink, COVER, onLamps(left, panel), gate)]
      : []),
    ...(right.length > 0
      ? [
          solid(
            'Limiter 2',
            BLACK,
            blink,
            { background_color: scheme.flash },
            onLamps(right, panel),
            gate
          )
        ]
      : [])
  ]
}

function blendAt(step: number, count: number, { warn, stop }: RevBar, tones: Tones): RgbColor {
  const place = count === 1 ? 0 : ((step - 1) / (count - 1)) * 100
  if (place >= stop) return tones[2]
  if (place >= warn) return mix(tones[1], tones[2], (place - warn) / (stop - warn))
  return mix(tones[0], tones[1], place / Math.max(warn, 1))
}

function toneOfStep(step: number, count: number, { warn, stop }: RevBar): Tone {
  const place = ((step - 0.5) / count) * 100
  return place >= stop ? 2 : place >= warn ? 1 : 0
}

export function stepColor(step: number, count: number, bar: RevBar, scheme: Scheme): RgbColor {
  const tones: Tones = [scheme.go, scheme.warn, scheme.stop]
  if (bar.paint !== 'blend') return tones[toneOfStep(step, count, bar)]
  const blended =
    bar.fill === 'tail'
      ? Math.min(Math.floor((step - 1) / TAIL_STEPS) * TAIL_STEPS + 2.5, count)
      : step
  return blendAt(blended, count, bar, tones)
}

export function barLayers(bar: RevBar, scheme: Scheme, panel: PanelSize): LayerParts {
  const { fill, paint, begin } = bar
  const steps = stepsOf(bar, panel).filter((lamps) => lamps.length > 0)
  const count = steps.length
  if (count === 0) return { effects: [], sprites: [] }
  const tones: Tones = [scheme.go, scheme.warn, scheme.stop]
  const limiter = limiterLayers(steps.flat(), bar, scheme, panel)
  if (inBlocks(bar) || fill === 'beat') {
    return { effects: [...blockLayers(steps, bar, tones, panel), ...limiter], sprites: [] }
  }

  const toneAt = (step: number): Tone => toneOfStep(step, count, bar)
  const colorAt = (step: number): RgbColor => stepColor(step, count, bar, scheme)
  const width = ((100 - begin) / count) * (1 - REST / count)
  const lightsAt = (step: number): number => begin + (step - EARLY) * width
  const lasting = fill !== 'dot' && fill !== 'tail'
  const allTogether = paint === 'together' && lasting
  const firstOf = (tone: Tone): number =>
    steps.findIndex((_, index) => toneAt(index + 1) >= tone) + 1
  const repaint = allTogether
    ? repaintedFrom(
        ...([2, 1] as const)
          .filter((tone) => firstOf(tone) > 0)
          .map((tone): Repaint => [rounded(lightsAt(firstOf(tone))), tones[tone]])
      )
    : {}

  const track =
    fill === 'track' ? trackLayers(steps, (index) => toneAt(index + 1), tones, panel) : []
  const native: BarRun[] =
    !allTogether && (fill === 'bar' || fill === 'track') ? barRuns(steps, panel) : []
  if (native.length > 0 && native.length <= MOST_RUNS) {
    const layers = native.map((run, index) => ({
      ...runLayer(run, colorAt, lightsAt),
      id: barName(index, native.length),
      ...onLamps(steps.slice(run.from, run.to + 1).flat(), panel)
    }))
    return { effects: [...track, ...layers, ...limiter], sprites: [] }
  }

  const levels = tailLevels(boxOf(steps.flat(), panel.width))
  const own = (step: number): RgbColor => (allTogether ? scheme.go : colorAt(step))
  const shade: BarShade = (step, now) => {
    if (fill === 'drain') return step > now ? own(step) : undefined
    if (lasting) return step <= now ? own(step) : undefined
    const level = fill === 'dot' ? Number(step === now) : (levels[now - step] ?? 0)
    if (level === 0) return undefined
    return fade(paint === 'together' ? tones[toneAt(now)] : own(step), level)
  }
  const after = lasting ? 0 : fill === 'dot' ? 1 : levels.length
  const pictures = barPictures(steps, panel, shade, after)
  const layers = pictures.map(({ sprite, from, frames, box }, index): LedEffect => ({
    type: 'sprite',
    id: barName(index, pictures.length),
    sprite: sprite.id,
    sprite_scaled: true,
    ...box,
    source: { binding: SHIFT_PROGRESS },
    minimum: rounded(lightsAt(from - 1)),
    maximum: rounded(lightsAt(from - 1 + frames)),
    ...repaint
  }))
  return {
    effects: [...track, ...layers, ...limiter],
    sprites: pictures.map(({ sprite }) => sprite)
  }
}
