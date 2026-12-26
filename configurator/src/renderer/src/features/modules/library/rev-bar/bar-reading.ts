import type { LedEffect, LedSpriteConfiguration, RgbColor } from '@shared/configuration-schema'
import { readMask } from '@shared/led-render'
import { SHIFT_PROGRESS } from '../demo-values'
import { BLACK, without } from '../layer-parts'
import type { LayerParts, PanelSize } from '../library-types'
import { lampPlayer } from '../play/lamp-player'
import type { BarFill } from './rev-bar'

const LONG_PAUSE_MS = 20000
const SAME_MOMENT = 0.05
const LAST_STEP = 0.2
const DIMMED = 0.6

type Frame = readonly RgbColor[]

export interface BarReading {
  moments: readonly number[]
  frames: readonly Frame[]
  steps: readonly (readonly number[])[]
  own: readonly RgbColor[]
  after: readonly RgbColor[]
  fill: BarFill
}

function changesOf(effect: LedEffect, sprites: readonly LedSpriteConfiguration[]): number[] {
  const { minimum = 0, maximum = 100, type } = effect
  const at = (share: number): number => minimum + share * (maximum - minimum)
  if (type === 'solid') {
    return [...(effect.conditions ?? []), ...(effect.color_rules ?? [])].map(
      ({ value = 0 }) => value
    )
  }
  if (type === 'steps') return (effect.steps ?? []).map(({ threshold = 0 }) => at(threshold))
  const frames = sprites.find(({ id }) => id === effect.sprite)?.frame_count ?? 1
  return Array.from({ length: frames }, (_, frame) => at(frame / frames))
}

function momentsOf({ effects, sprites = [] }: LayerParts): number[] {
  const changes = effects
    .flatMap((effect) => changesOf(effect, sprites))
    .sort((one, two) => one - two)
    .filter((value, at, all) => at === 0 || value - (all[at - 1] ?? 0) > SAME_MOMENT)
  const between = changes.map((value, at) => (value + (changes[at + 1] ?? value + LAST_STEP)) / 2)
  return (changes[0] ?? 1) > 0 ? [0, ...between] : between
}

export function framesAt(
  { effects, sprites }: LayerParts,
  panel: PanelSize,
  moments: readonly number[]
): RgbColor[][] {
  const steady = effects.map((effect) => ({
    ...without(effect, 'blink_ms'),
    ...(effect.color_rules
      ? { color_rules: effect.color_rules.map(({ op, value, color }) => ({ op, value, color })) }
      : {})
  }))
  const player = lampPlayer({ effects: steady, sprites }, { ...panel, strip: false })
  return moments.map((value, at) =>
    player
      .frame((at + 1) * LONG_PAUSE_MS, { [SHIFT_PROGRESS]: value }, false)
      .map((color) => color.toUpperCase() as RgbColor)
  )
}

function lightOf(color: RgbColor = BLACK): number {
  return [1, 3, 5].reduce((sum, at) => sum + Number.parseInt(color.slice(at, at + 2), 16), 0)
}

function litIn(frame: Frame): number[] {
  return frame.flatMap((color, lamp) => (lightOf(color) > 0 ? [lamp] : []))
}

function stepsIn(lit: readonly (readonly number[])[], drains: boolean): number[][] {
  const seen = new Set<number>()
  return lit.flatMap((lamps, at) => {
    const changed = drains
      ? (lit[at - 1] ?? []).filter((lamp) => !lamps.includes(lamp))
      : lamps.filter((lamp) => !seen.has(lamp))
    for (const lamp of changed) seen.add(lamp)
    return changed.length > 0 ? [changed] : []
  })
}

export function readBar(parts: LayerParts, panel: PanelSize): BarReading {
  const moments = momentsOf(parts)
  const frames = framesAt(parts, panel, moments)
  const lit = frames.map(litIn)
  const drains = (lit[0]?.length ?? 0) > (lit.at(-1)?.length ?? 0)
  const steps = stepsIn(lit, drains)
  const lamps = steps.map(([lamp = 0]) => lamp)
  const born = lamps.map((lamp) => frames.findIndex((frame) => lightOf(frame[lamp]) > 0))
  const own = lamps.map((lamp, at) => frames[born[at] ?? 0]?.[lamp] ?? BLACK)
  const after = steps.slice(0, -1).map((_, at) => {
    const dark = frames.find((frame) => lightOf(frame[lamps[at] ?? 0]) === 0)
    return dark?.[lamps[at + 1] ?? 0] ?? BLACK
  })
  const [first = 0] = lamps
  const next = lightOf(frames[(born[0] ?? 0) + 1]?.[first])
  const fill =
    drains ? 'drain'
    : steps.length < 2 ? 'bar'
    : next === 0 ? 'dot'
    : next < lightOf(own[0]) * DIMMED ? 'tail'
    : 'bar'
  return { moments, frames, steps, own, after, fill }
}

export function blockSteps(
  layers: readonly LedEffect[],
  { width, height }: PanelSize
): number[][] {
  return layers.map(({ panel_mask: mask }) =>
    readMask(mask ?? '', width * height).flatMap((lit, lamp) => (lit ? [lamp] : []))
  )
}

export function blockFill([first]: readonly LedEffect[]): BarFill {
  if (first?.blink_ms) return 'beat'
  if (first?.conditions?.[0]?.op === 'below') return 'drain'
  const gone = first?.color_rules ?? []
  if (!gone.some(({ color }) => color === BLACK)) return 'bar'
  return gone.every(({ color }) => color === BLACK) ? 'dot' : 'tail'
}
