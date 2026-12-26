import type { BarArea, BarOrder, RevBar } from './rev-bar'

interface Cell {
  x: number
  y: number
  at: number
}

type Line = Cell[]

export interface OrderShape {
  lines: (width: number, height: number, bar: RevBar) => Line[]
  whole?: boolean
  path?: boolean
  join?: (line: Line, width: number, height: number) => Line[]
}

const RING_SPOKES = 16

function cells(width: number, height: number): Line {
  return Array.from({ length: width * height }, (_, at) => ({
    x: at % width,
    y: Math.floor(at / width),
    at
  }))
}

function depthAt({ x, y }: { x: number; y: number }, width: number, height: number): number {
  return Math.min(x, y, width - 1 - x, height - 1 - y)
}

function toMiddle(x: number, width: number): number {
  return Math.floor(Math.abs(x - (width - 1) / 2))
}

function by(...keys: readonly ((cell: Cell) => number)[]): (one: Cell, two: Cell) => number {
  return (one, two) => {
    for (const key of keys) {
      const gap = key(one) - key(two)
      if (gap) return gap
    }
    return 0
  }
}

function grouped(list: readonly Cell[], key: (cell: Cell) => number): Line[] {
  const lines = new Map<number, Line>()
  for (const cell of list) lines.set(key(cell), [...(lines.get(key(cell)) ?? []), cell])
  return [...lines].sort(([one], [two]) => one - two).map(([, line]) => line)
}

function turnOf(width: number, height: number): (cell: Cell) => number {
  return ({ x, y }) =>
    (Math.atan2((width - 1) / 2 - x, y - (height - 1) / 2) / (2 * Math.PI) + 1) % 1
}

function reachOf(width: number, height: number): (cell: Cell) => number {
  return ({ x, y }) => (x - (width - 1) / 2) ** 2 + (y - (height - 1) / 2) ** 2
}

function rowsUp(width: number, height: number): Line[] {
  return grouped(cells(width, height), ({ y }) => height - 1 - y)
}

function columnsAcross(width: number, height: number): Line[] {
  return grouped(cells(width, height), ({ x }) => x).map((line) => line.reverse())
}

function squaresOut(width: number, height: number): Line[] {
  const sorted = cells(width, height).sort(by(turnOf(width, height)))
  return grouped(sorted, (cell) => -depthAt(cell, width, height))
}

function around(width: number, height: number, { area }: RevBar): Line[] {
  const turn = turnOf(width, height)
  const sorted = cells(width, height).sort(by(turn, reachOf(width, height)))
  if (area !== 'all') return sorted.map((cell) => [cell])
  return grouped(sorted, (cell) => Math.floor(turn(cell) * RING_SPOKES + 1e-9))
}

function spiralIn(width: number, height: number): Line[] {
  let [left, right, top, bottom] = [0, width - 1, 0, height - 1]
  const lines: Line[] = []
  const add = (line: Line): void => {
    if (line.length > 0) lines.push(line)
  }
  const span = (from: number, to: number): number[] =>
    Array.from({ length: Math.abs(to - from) + 1 }, (_, step) => from + Math.sign(to - from) * step)
  const cell = (x: number, y: number): Cell => ({ x, y, at: y * width + x })
  while (left <= right && top <= bottom) {
    const [x0, x1, y0, y1] = [left, right, top, bottom]
    add(span(y1, y0).map((y) => cell(x0, y)))
    if (++left > right) break
    add(span(x0 + 1, x1).map((x) => cell(x, y0)))
    if (++top > bottom) break
    add(span(y0 + 1, y1).map((y) => cell(x1, y)))
    if (--right < left) break
    add(span(x1 - 1, x0 + 1).map((x) => cell(x, y1)))
    --bottom
  }
  return lines
}

function fromCorner(width: number, height: number): (cell: Cell) => number {
  return (cell) => {
    const { x, y } = cell
    const depth = depthAt(cell, width, height)
    return y === depth || y === height - 1 - depth
      ? Math.min(x - depth, width - 1 - depth - x)
      : Math.min(y - depth, height - 1 - depth - y)
  }
}

function slanted(width: number, height: number, { mirror, way }: RevBar): Line[] {
  const down = mirror && way === 'back'
  const sorted = cells(width, height).sort(by(({ x }) => toMiddle(x, width)))
  return grouped(sorted, ({ x, y }) => {
    const up = down ? y : height - 1 - y
    return up + (mirror ? toMiddle(x, width) : x)
  })
}

export const ORDER_SHAPES: Readonly<Record<BarOrder, OrderShape>> = {
  ring: { lines: around },
  rows: { lines: rowsUp, whole: true },
  columns: { lines: columnsAcross, whole: true },
  centre: {
    lines: squaresOut,
    join: (line, width, height) => grouped(line, (cell) => -fromCorner(width, height)(cell))
  },
  arrow: { lines: slanted, whole: true },
  snake: {
    lines: (width, height) =>
      rowsUp(width, height).map((line, index) => (index % 2 ? line.reverse() : line)),
    path: true
  },
  spiral: {
    lines: (width, height, { mirror }) =>
      mirror ? squaresOut(width, height).reverse() : spiralIn(width, height),
    path: true
  }
}

type AreaTest = (x: number, y: number, width: number, height: number) => boolean

const onEdge: AreaTest = (x, y, width, height) => depthAt({ x, y }, width, height) === 0

export const AREA_TESTS: Readonly<Record<BarArea, AreaTest>> = {
  arc: (x, y, width, height) =>
    onEdge(x, y, width, height) && (y < height - 1 || x === 0 || x === width - 1),
  frame: onEdge,
  sides: (x, _y, width) => x === 0 || x === width - 1,
  ends: (_x, y, _width, height) => y === 0 || y === height - 1,
  top: (_x, y) => y === 0,
  all: () => true
}

export function inGear(lamp: number, width: number, height: number): boolean {
  const x = lamp % width
  const y = Math.floor(lamp / width)
  return Math.abs(x - (width - 1) / 2) < 2 && Math.abs(y - (height - 1) / 2) < 3
}

export function lampUnits(bar: RevBar, width: number, height: number): number[][][] {
  if (bar.order === 'own') return []
  const { lines, join } = ORDER_SHAPES[bar.order]
  const inside = AREA_TESTS[bar.area]
  const twins = (line: Line): number[][] =>
    line
      .filter(({ x }) => x <= (width - 1) / 2)
      .map(({ x, y, at }) => [...new Set([at, y * width + width - 1 - x])])
  const units = (line: Line): number[][] => {
    if (!bar.mirror) return line.map(({ at }) => [at])
    return join
      ? join(line, width, height).map((unit) => unit.map(({ at }) => at))
      : twins(line)
  }
  return lines(width, height, bar)
    .map((line) =>
      units(
        line.filter(
          ({ x, y, at }) => inside(x, y, width, height) && !(bar.gear && inGear(at, width, height))
        )
      )
    )
    .filter((line) => line.length > 0)
}
