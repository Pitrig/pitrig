import type { HardwareDeviceConfiguration, LedEffect } from '@shared/configuration-schema'
import { sameValue } from '@shared/template-settings'
import type { GroupChoice } from '../../layers/group-names'
import type { Scheme } from '../color-schemes'
import { without } from '../layer-parts'
import type { LayerParts, PanelSize } from '../library-types'
import { samePicture } from '../merge-pictures'
import { isPanel } from '../place/lamp-target'
import { isSmall } from '../place/panel-place'
import { barLayers, EARLY, REST, stepColor } from './bar-layers'
import { rankOf } from './bar-names'
import { blockFill, blockSteps, framesAt, readBar, type BarReading } from './bar-reading'
import { inBlocks, sizesOf, stepsOf, waysOf } from './bar-steps'
import { middleGears } from './gear-layer'
import { inGear } from './lamp-orders'
import { sameSteps } from './own-order'
import {
  BAR_AREAS,
  BAR_ORDERS,
  BAR_PRESETS,
  FIRST_BAR,
  type BarFill,
  type BarFlash,
  type BarPaint,
  type RevBar
} from './rev-bar'

export interface SavedBar {
  bar: RevBar
  layers: readonly number[]
  exact: boolean
}

type Edges = Pick<RevBar, 'warn' | 'stop'>

const BAR_LAYER = /^(Revs|Rev track|Limiter)( \d+)?$/
const MAIN_LAYER = /^Revs( \d+)?$/
const NAMES = ['id', 'sprite', 'group'] as const
const SWAP_BLINK_MS = 240
const OTHER_HALF = 'Limiter 2'
const LATEST_BEGIN = 90
const EDGE_STEPS = [5, 1]
const TRIED = 24

function flashOf(limiters: readonly LedEffect[]): BarFlash {
  const [first] = limiters
  if (!first) return 'none'
  const isSwap = first.blink_ms === SWAP_BLINK_MS || limiters.some(({ id }) => id === OTHER_HALF)
  if (isSwap) return 'swap'
  return first.background_color ? 'bar' : 'all'
}

function shapesWith(
  steps: readonly (readonly number[])[],
  { gear }: Pick<RevBar, 'gear'>,
  panel: PanelSize
): RevBar[] {
  const lamps = [steps.flat()]
  const areas = BAR_AREAS.filter((area) =>
    sameSteps([stepsOf({ ...FIRST_BAR, area, gear, size: 'all' }, panel).flat()], lamps)
  )
  const built = areas.flatMap((area) =>
    BAR_ORDERS.flatMap((order) =>
      [true, false].flatMap((mirror) => {
        const base: RevBar = { ...FIRST_BAR, area, order, mirror, gear }
        return waysOf(base).flatMap((way) =>
          sizesOf({ ...base, way }, panel).map((size): RevBar => ({ ...base, way, size }))
        )
      })
    )
  )
  const ready = BAR_PRESETS.map(({ bar }): RevBar => ({ ...bar, gear }))
  return [...ready.filter(({ area }) => areas.includes(area)), ...built]
}

function beginOf({ steps }: BarReading, first: number): number {
  const count = steps.length
  const width = ((1 - EARLY) / count) * (1 - REST / count)
  const begin = Math.round((first - width * 100) / (1 - width))
  return Number.isFinite(begin) ? Math.min(Math.max(begin, 0), LATEST_BEGIN) : 0
}

function firstChange({ effects: [first], sprites = [] }: LayerParts): number {
  const { minimum = 0, maximum = 100, steps, sprite } = first ?? {}
  const frames = sprites.find(({ id }) => id === sprite)?.frame_count ?? 1
  return minimum + (steps?.[0]?.threshold ?? 1 / frames) * (maximum - minimum)
}

function blockEdges(layers: readonly LedEffect[]): Edges & Pick<RevBar, 'begin'> {
  const [first = 0, ...later] = layers.map(({ conditions }) => conditions?.[0]?.value ?? 0)
  const begin = first <= 1 ? 0 : first
  if (later.length > 0) {
    const [warn = begin, stop = Math.max(warn, FIRST_BAR.stop)] = later
    return { begin, warn, stop }
  }
  const [stop = begin, warn = begin] = (layers[0]?.color_rules ?? []).map(({ value }) => value)
  return { begin, warn, stop }
}

function edgesEvery(percent: number): Edges[] {
  const marks = Array.from({ length: 100 / percent + 1 }, (_, at) => at * percent)
  return marks.flatMap((warn) =>
    marks.filter((stop) => stop >= warn).map((stop): Edges => ({ warn, stop }))
  )
}

function edgesFor(bar: RevBar, reading: BarReading, scheme: Scheme): Edges[] {
  const count = reading.steps.length
  const shifted = bar.fill === 'drain' && bar.paint === 'together'
  const shown = shifted ? reading.after : reading.own
  const colorAt = (step: number, tried: RevBar): string =>
    stepColor(step, count, tried, scheme).toUpperCase()
  const far = ({ warn, stop }: Edges): number =>
    Math.abs(warn - FIRST_BAR.warn) + Math.abs(stop - FIRST_BAR.stop)
  for (const percent of EDGE_STEPS) {
    const found = edgesEvery(percent).filter((edges) =>
      shown.every((color, at) => color === colorAt(at + 1, { ...bar, ...edges }))
    )
    if (found.length > 0) return found.sort((one, two) => far(one) - far(two))
  }
  return []
}

function sameFrames(parts: LayerParts, reading: BarReading, panel: PanelSize): boolean {
  const drawn = framesAt(parts, panel, reading.moments)
  return drawn.every((frame, at) =>
    frame.every((color, lamp) => color === reading.frames[at]?.[lamp])
  )
}

function onlyRevs({ effects, sprites }: LayerParts): LayerParts {
  return { effects: effects.filter(({ id }) => id?.startsWith('Revs')), sprites }
}

function sameLayers(one: LayerParts, two: LayerParts): boolean {
  if (one.effects.length !== two.effects.length) return false
  return one.effects.every((effect, at) => {
    const other = two.effects[at] ?? {}
    if (!sameValue(without(effect, ...NAMES), without(other, ...NAMES))) return false
    const drawn = one.sprites?.find(({ id }) => id === effect.sprite)
    const saved = two.sprites?.find(({ id }) => id === other.sprite)
    return drawn === saved || (drawn && saved && samePicture(drawn, saved)) || false
  })
}

function blockBars(shape: RevBar, revs: readonly LedEffect[]): RevBar[] {
  const { fill } = shape
  const repainted = (revs[0]?.color_rules ?? []).length > 0 && fill !== 'dot' && fill !== 'tail'
  const likely: BarPaint = repainted || revs.length === 1 ? 'together' : 'zones'
  const bar: RevBar = { ...shape, ...blockEdges(revs) }
  return ([likely, 'together', 'zones'] as const).map((paint) => ({ ...bar, paint }))
}

function likelyFills({ fill }: RevBar, steps: number): readonly BarFill[] {
  if (fill === 'track' || fill === 'drain') return [fill]
  if (steps === 1) return ['bar', 'dot', 'tail']
  if (fill === 'tail') return ['tail', 'bar']
  return fill === 'bar' ? ['bar', 'tail'] : [fill]
}

function steppedBars(
  shape: RevBar,
  revs: LayerParts,
  reading: BarReading,
  scheme: Scheme
): RevBar[] {
  const begin = beginOf(reading, firstChange(revs))
  const together = revs.effects.some(({ color_rules: rules = [] }) => rules.length > 0)
  const paints: readonly BarPaint[] = together ? ['together'] : ['zones', 'blend', 'together']
  const bars = paints.flatMap((paint) =>
    likelyFills(shape, reading.steps.length).flatMap((fill) => {
      const base: RevBar = { ...shape, paint, fill, begin }
      return edgesFor(base, reading, scheme).map((edges): RevBar => ({ ...base, ...edges }))
    })
  )
  return [...bars, { ...shape, begin }]
}

function layersNamed(
  { effects = [] }: HardwareDeviceConfiguration,
  name: RegExp
): readonly number[] {
  return effects.flatMap((effect, at) =>
    name.test(effect.id ?? '') && rankOf(effect) !== undefined ? [at] : []
  )
}

export function hasBar(device: HardwareDeviceConfiguration): boolean {
  return isPanel(device) && layersNamed(device, MAIN_LAYER).length > 0
}

export function groupOfBar(device: HardwareDeviceConfiguration): GroupChoice {
  const [first = -1] = layersNamed(device, MAIN_LAYER)
  return device.effects?.[first]?.group || undefined
}

export function barLayersOf(device: HardwareDeviceConfiguration): readonly number[] {
  return layersNamed(device, BAR_LAYER)
}

export function savedBar(
  device: HardwareDeviceConfiguration,
  panel: PanelSize,
  scheme: Scheme
): SavedBar | undefined {
  const { effects = [], sprites = [] } = device
  const layers = barLayersOf(device)
  const saved = { effects: layers.flatMap((at) => effects[at] ?? []), sprites }
  const named = (name: string): LedEffect[] =>
    saved.effects.filter(({ id }) => id?.startsWith(name))
  const revs = onlyRevs(saved)
  const [first] = revs.effects
  if (!first) return undefined
  const reading = readBar(revs, panel)
  const blocks = first.type === 'solid'
  const steps = blocks ? blockSteps(revs.effects, panel) : reading.steps
  const track = named('Rev track').length > 0
  const fill = track ? 'track' : blocks ? blockFill(revs.effects) : reading.fill
  const under = steps.flat().some((lamp) => inGear(lamp, panel.width, panel.height))
  const gear = !isSmall(panel) && middleGears(device, panel).length > 0 && !under
  const flash = flashOf(named('Limiter'))
  const size = !blocks ? FIRST_BAR.size : steps.length > 1 ? 'third' : 'all'
  const drawn: RevBar = { ...FIRST_BAR, order: 'own', own: steps, size, gear, fill, flash }
  const found = shapesWith(steps, drawn, panel).find(
    (shape) =>
      fill === 'beat' || (inBlocks(shape) === blocks && sameSteps(stepsOf(shape, panel), steps))
  )
  const shape: RevBar = found ? { ...found, own: [], fill, flash } : drawn
  const bars = blocks
    ? blockBars(shape, revs.effects)
    : steppedBars(shape, revs, reading, scheme)
  const exact = bars.find((bar) => sameLayers(barLayers(bar, scheme, panel), saved))
  const alike = bars
    .slice(0, TRIED)
    .find((bar) => sameFrames(onlyRevs(barLayers(bar, scheme, panel)), reading, panel))
  const bar = exact ?? alike ?? bars.at(-1) ?? shape
  return { bar, layers, exact: exact !== undefined }
}
