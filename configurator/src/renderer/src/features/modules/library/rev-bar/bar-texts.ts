import type { UiStringKey } from '@shared/ui-string-keys'
import { t } from '@shared/ui-text'
import type { BarOrder, BarSize, BarWay, RevBar } from './rev-bar'

type LastPart<Branch extends string> = UiStringKey extends infer Key
  ? Key extends `${Branch}.${infer Id}`
    ? Id
    : never
  : never

type WayName = LastPart<'modules.library.revBar.ways'>
type SizeName = LastPart<'modules.library.revBar.sizes'>
type Ways = Partial<Readonly<Record<BarWay, WayName>>>

const UP_AND_DOWN: Ways = { along: 'up', back: 'down' }

const EVEN_WAYS: Readonly<Record<BarOrder, Ways>> = {
  rows: { ...UP_AND_DOWN, out: 'fromMiddle', in: 'toMiddle' },
  ring: { ...UP_AND_DOWN, out: 'fromSides', in: 'toSides' },
  columns: { along: 'fromEdges', back: 'fromMiddle' },
  centre: { along: 'fromCentre', back: 'toCentre' },
  arrow: UP_AND_DOWN,
  snake: UP_AND_DOWN,
  spiral: { along: 'toCentre', back: 'fromCentre' }
}

const ONE_SIDED_WAYS: Readonly<Record<BarOrder, Ways>> = {
  ...EVEN_WAYS,
  columns: { along: 'right', back: 'left' },
  ring: { along: 'clockwise', back: 'counterclockwise' },
  arrow: { along: 'forward', back: 'backward' }
}

const ONE_SIDED_SIZES: Readonly<Record<BarSize, SizeName>> = {
  '1': 'one',
  '2': 'two',
  '4': 'four',
  line: 'line',
  third: 'third',
  all: 'all'
}
const EVEN_SIZES: Readonly<Record<BarSize, SizeName>> = {
  ...ONE_SIDED_SIZES,
  '1': 'pair',
  '2': 'twoPairs',
  '4': 'fourPairs'
}
const SQUARE_SIZES: Readonly<Record<BarSize, SizeName>> = {
  ...EVEN_SIZES,
  '1': 'part',
  line: 'square'
}

export function orderName(order: RevBar['order'], mirror: boolean): string {
  const name = order === 'arrow' && !mirror ? 'slant' : order
  return t(`modules.library.revBar.orders.${name}`)
}

export function wayName({ order, mirror }: RevBar, way: BarWay): string {
  const ways = order === 'own' ? UP_AND_DOWN : (mirror ? EVEN_WAYS : ONE_SIDED_WAYS)[order]
  return t(`modules.library.revBar.ways.${ways[way] ?? 'up'}`)
}

export function sizeName({ order, mirror }: RevBar, size: BarSize): string {
  const even = order === 'centre' ? SQUARE_SIZES : EVEN_SIZES
  return t(`modules.library.revBar.sizes.${(mirror ? even : ONE_SIDED_SIZES)[size]}`)
}
