import type { PanelSize } from '../library-types'
import { isSmall } from '../place/panel-place'
import { inGear, lampUnits, ORDER_SHAPES } from './lamp-orders'
import {
  BAR_AREAS,
  BAR_FILLS,
  BAR_FLASHES,
  BAR_ORDERS,
  BAR_PAINTS,
  FIRST_BAR,
  type BarFill,
  type BarOrder,
  type BarPaint,
  type BarSize,
  type BarWay,
  type RevBar
} from './rev-bar'

const UP_OR_DOWN: readonly BarWay[] = ['along', 'back']
const ALL_WAYS: readonly BarWay[] = ['along', 'back', 'out', 'in']
const MOST_BLOCKS = 3

export function waysOf({ order, mirror }: RevBar): readonly BarWay[] {
  return order === 'rows' || (order === 'ring' && mirror) ? ALL_WAYS : UP_OR_DOWN
}

export function inBlocks({ order, size, own }: RevBar): boolean {
  if (size !== 'third' && size !== 'all') return false
  return order !== 'own' || own.length <= MOST_BLOCKS
}

function isWhole(bar: RevBar): boolean {
  return inBlocks(bar) && (bar.order === 'own' ? bar.own.length < 2 : bar.size === 'all')
}

export function naturalSize({ order, area }: RevBar): BarSize {
  if (area !== 'all' || order === 'own') return '1'
  return ORDER_SHAPES[order].whole || order === 'ring' ? 'line' : '1'
}

export function sizesOf(bar: RevBar, { width, height }: PanelSize): readonly BarSize[] {
  if (bar.order === 'own') return []
  const line: BarSize[] = lampUnits(bar, width, height).some((units) => units.length > 1)
    ? ['line']
    : []
  if (bar.order === 'centre' && bar.mirror) return ['1', ...line, 'third', 'all']
  return ['1', '2', '4', ...line, 'third', 'all']
}

export function fillsOf(bar: RevBar): readonly BarFill[] {
  return isWhole(bar) ? ['bar', 'beat'] : BAR_FILLS
}

export function paintsOf(bar: RevBar): readonly BarPaint[] {
  if (isWhole(bar) || bar.fill === 'beat') return []
  return inBlocks(bar) ? BAR_PAINTS.filter((paint) => paint !== 'blend') : BAR_PAINTS
}

type Units = number[][]

function merged(one: Units, two: Units): Units {
  if (one === two) return one
  return Array.from({ length: Math.max(one.length, two.length) }, (_, index) => [
    ...(one[index] ?? []),
    ...(two[index] ?? [])
  ])
}

function outward(lines: readonly Units[]): Units[] {
  const half = Math.ceil(lines.length / 2)
  return Array.from({ length: half }, (_, index) =>
    merged(lines[half - 1 - index] ?? [], lines[lines.length - half + index] ?? [])
  )
}

function backward(lines: readonly Units[], path: boolean): Units[] {
  return [...lines].reverse().map((line) => (path ? [...line].reverse() : line))
}

function directed(lines: Units[], way: BarWay, path: boolean): Units[] {
  switch (way) {
    case 'along':
      return lines
    case 'back':
      return backward(lines, path)
    case 'out':
      return outward(lines)
    case 'in':
      return outward(lines).reverse()
  }
}

function inThirds(parts: readonly (readonly number[])[]): number[][] {
  const total = parts.flat().length
  const lampsBefore = (count: number): number => parts.slice(0, count).flat().length
  const cutNear = (share: number): number => {
    const wanted = (total * share) / 3
    let best = 0
    for (let count = 1; count <= parts.length; ++count) {
      if (Math.abs(lampsBefore(count) - wanted) < Math.abs(lampsBefore(best) - wanted)) best = count
    }
    return best
  }
  const [first, second] = [cutNear(1), cutNear(2)]
  return [parts.slice(0, first), parts.slice(first, second), parts.slice(second)]
    .map((list) => list.flat())
    .filter((lamps) => lamps.length > 0)
}

function chunks<Entry>(list: readonly Entry[], size: number): Entry[][] {
  return Array.from({ length: Math.ceil(list.length / size) }, (_, index) =>
    list.slice(index * size, (index + 1) * size)
  )
}

export function stepsOf(bar: RevBar, { width, height }: PanelSize): number[][] {
  const { order, way, size, gear, mirror, own } = bar
  if (order === 'own') {
    const seen = (lamp: number): boolean =>
      lamp < width * height && !(gear && inGear(lamp, width, height))
    return own.map((lamps) => lamps.filter(seen)).filter((lamps) => lamps.length > 0)
  }
  const lines = lampUnits(bar, width, height)
  const chosen = waysOf(bar).includes(way) ? way : 'along'
  const flow =
    order === 'arrow' && mirror
      ? lines
      : directed(lines, chosen, ORDER_SHAPES[order].path === true)
  if (size === 'all') return [flow.flat(2)]
  if (size === 'third') {
    return inThirds(flow.length > 2 ? flow.map((line) => line.flat()) : flow.flat())
  }
  if (size === 'line') return flow.map((line) => line.flat())
  return chunks(flow.flat(), Number(size)).map((units) => units.flat())
}

function known<Choice>(list: readonly Choice[], value: Choice, otherwise: Choice): Choice {
  return list.includes(value) ? value : otherwise
}

export function settledBar(bar: RevBar, panel: PanelSize): RevBar {
  const next: RevBar = {
    ...bar,
    gear: bar.gear && !isSmall(panel),
    area: known(BAR_AREAS, bar.area, FIRST_BAR.area),
    fill: known(BAR_FILLS, bar.fill, FIRST_BAR.fill),
    paint: known(BAR_PAINTS, bar.paint, FIRST_BAR.paint),
    flash: known(BAR_FLASHES, bar.flash, FIRST_BAR.flash)
  }
  if (next.order !== 'own') {
    next.order = known<BarOrder>(BAR_ORDERS, next.order, 'ring')
    next.way = known(waysOf(next), next.way, 'along')
    next.size = known(sizesOf(next, panel), next.size, naturalSize(next))
  }
  next.fill = known(fillsOf(next), next.fill, 'bar')
  return next
}
