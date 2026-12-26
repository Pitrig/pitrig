import type { LedEffect, RgbColor } from '@shared/configuration-schema'
import type { Scheme } from '../color-schemes'
import { revsAt, SHIFT_PROGRESS } from '../demo-values'
import {
  BLACK,
  COVER,
  fade,
  FLOWS,
  gauge,
  layers,
  line,
  ramp,
  reads,
  repaints,
  run,
  solid,
  stepsOfColors,
  when
} from '../layer-parts'
import { stripItem, type NamedId, type StripItem } from '../library-item'
import type { LampFlow } from '../library-types'
import { rowEnds, share, wholeRow } from '../strip-moves'
import {
  atLimit,
  blendedColors,
  fullAt,
  halfOf,
  limiter,
  movingDot,
  reach,
  revSteps,
  zoneColors
} from './strip-parts'

const PITRIG: readonly RgbColor[] = ['#4B2BD6', '#A15CF7', '#FF2D95', '#FFFFFF']

function trails(lamps: number, flow: LampFlow, colors: readonly RgbColor[]): LedEffect[] {
  const top = fullAt(reach(lamps, flow))
  const step = top / reach(lamps, flow)
  return colors.map((color, index) =>
    gauge(
      `Revs ${index + 1}`,
      color,
      wholeRow(lamps),
      reads(SHIFT_PROGRESS, step * index, top + step * index),
      FLOWS[flow]
    )
  )
}

function everyOther(lamps: number): LedEffect {
  const half = halfOf(lamps)
  const wide = Math.max(1, Math.ceil(half / 16))
  const starts = Array.from({ length: 8 }, (_, index) => index * 2 * wide).filter(
    (start) => start + wide <= half
  )
  return line(
    ...starts.map((start) => run(start, wide)),
    ...[...starts].reverse().map((start) => run(lamps - start - wide, wide))
  )
}

function inThirds({ go, stop, info }: Scheme): (count: number) => RgbColor[] {
  return (count) =>
    Array.from({ length: count }, (_, index) => {
      const third = Math.floor((index * 3) / count)
      return third === 0 ? go : third === 1 ? stop : info
    })
}

type RevLayers = (scheme: Scheme, lamps: number, flow: LampFlow) => LedEffect[]

function revItem(
  id: NamedId<'modules.library.strip'>,
  build: RevLayers,
  flows = true
): StripItem {
  return stripItem(
    id,
    'revs',
    (scheme, lamps, flow = 'in') => layers(...build(scheme, lamps, flow)),
    revsAt,
    { flows }
  )
}

export const REV_ITEMS: readonly StripItem[] = [
  revItem('classic', (scheme, lamps, flow) => [
    revSteps(lamps, flow, zoneColors(scheme)),
    limiter(lamps, scheme.flash)
  ]),
  revItem('smooth', ({ go, warn, stop }, lamps, flow) => [
    revSteps(lamps, flow, blendedColors(go, warn, stop)),
    limiter(lamps, stop)
  ]),
  revItem('formula', (scheme, lamps, flow) => [
    revSteps(lamps, flow, inThirds(scheme)),
    limiter(lamps, scheme.info)
  ]),
  revItem('blocks', ({ go, warn, stop, flash }, lamps, flow) => [
    revSteps(lamps, flow, () => [go, warn, stop]),
    limiter(lamps, flash)
  ]),
  revItem('double', ({ go, stop, flash }, lamps, flow) => {
    const second = reads(SHIFT_PROGRESS, 55, fullAt(reach(lamps, flow)))
    return [
      gauge('Revs', go, wholeRow(lamps), reads(SHIFT_PROGRESS, 0, 55), FLOWS[flow]),
      gauge('Revs 2', stop, wholeRow(lamps), second, FLOWS[flow]),
      limiter(lamps, flash)
    ]
  }),
  revItem('trails', ({ ink, go, flash }, lamps, flow) => [
    ...trails(lamps, flow, [ink, fade(go, 0.6), fade(go, 0.25), fade(go, 0.08)]),
    limiter(lamps, flash)
  ]),
  revItem('dot', ({ ink, go, flash }, lamps, flow) => [
    ...movingDot(lamps, {
      id: 'Revs',
      binding: SHIFT_PROGRESS,
      range: [0, fullAt(reach(lamps, flow))],
      color: ink,
      base: fade(go, 0.16),
      tail: 1,
      flow
    }),
    limiter(lamps, flash)
  ]),
  revItem('comb', (scheme, lamps, flow) => [
    revSteps(
      lamps,
      flow,
      (count) => zoneColors(scheme)(Math.max(1, Math.ceil(count / 2))),
      everyOther(lamps)
    ),
    limiter(lamps, scheme.flash)
  ]),
  revItem('violet', (_scheme, lamps, flow) => [
    revSteps(lamps, flow, blendedColors(...PITRIG)),
    limiter(lamps, '#FFFFFF')
  ]),
  revItem(
    'corners',
    ({ go, warn, stop, flash }, lamps) => {
      const where = rowEnds(lamps, Math.min(3, share(lamps, 0.2)))
      return [
        {
          type: 'steps',
          id: 'Revs',
          ...where,
          ...reads(SHIFT_PROGRESS, 25, 90),
          steps: stepsOfColors([go, warn, stop])
        },
        solid('Limiter', flash, { blink_ms: 150 }, COVER, where, atLimit())
      ]
    },
    false
  ),
  revItem('mono', ({ go, warn, stop }, lamps, flow) => [
    gauge(
      'Revs',
      go,
      wholeRow(lamps),
      reads(SHIFT_PROGRESS, 0, fullAt(reach(lamps, flow))),
      FLOWS[flow],
      ramp([0, go], [55, go], [78, warn], [96, stop])
    ),
    limiter(lamps, stop)
  ]),
  revItem(
    'light',
    ({ go, warn, stop, flash }, lamps) => [
      solid(
        'Revs',
        go,
        wholeRow(lamps),
        when(SHIFT_PROGRESS, 'at_or_above', 40),
        repaints(
          SHIFT_PROGRESS,
          ['at_or_above', 100, flash, 150],
          ['at_or_above', 85, stop],
          ['at_or_above', 65, warn]
        )
      )
    ],
    false
  ),
  revItem(
    'beat',
    ({ go, warn, stop, flash }, lamps) => [
      solid(
        'Revs',
        go,
        { blink_ms: 640 },
        wholeRow(lamps),
        when(SHIFT_PROGRESS, 'at_or_above', 25),
        repaints(SHIFT_PROGRESS, ['at_or_above', 80, stop, 160], ['at_or_above', 50, warn, 320])
      ),
      limiter(lamps, flash)
    ],
    false
  ),
  revItem('halves', (scheme, lamps, flow) => {
    const half = halfOf(lamps)
    const blink = { blink_ms: 240 }
    const swapped = { ...blink, background_color: scheme.flash }
    return [
      revSteps(lamps, flow, zoneColors(scheme)),
      solid('Limiter', scheme.flash, blink, COVER, line(run(0, half)), atLimit()),
      solid('Limiter 2', BLACK, swapped, line(run(half, lamps - half)), atLimit())
    ]
  }),
  revItem(
    'flash',
    ({ warn, ink }, lamps) => [
      solid('Ready', fade(warn, 0.6), rowEnds(lamps, 1), when(SHIFT_PROGRESS, 'at_or_above', 80)),
      limiter(lamps, ink)
    ],
    false
  )
]
