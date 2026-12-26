import type { LedEffect, RgbColor } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { endsOfStrip } from '../cars-alongside'
import type { Scheme } from '../color-schemes'
import { COMMON_FLAGS, FLAG_STACK, type SetFlag, type SetLook } from '../flag-looks'
import { sideFlagLook, stripFlagLook } from '../flag-strip-looks'
import { COVER, layers, motion, whenOn } from '../layer-parts'
import type { NamedId } from '../library-item'
import type { LayerParts } from '../library-types'
import { joinedApart } from '../merge-pictures'
import { placedOnStrip } from '../place/strip-place'
import { STRIP_ITEMS } from '../strip/strip-items'
import { rowEnds } from '../strip-moves'
import type { SceneId } from './scenes'
import { FLAGS_PART, type LampSet, type SetContext, type SetPart } from './set-types'

type StripItemId = NamedId<'modules.library.strip'>
type FlagBuild = (flag: SetFlag, look: SetLook, context: SetContext) => LayerParts

const SIDE = 3
const CAR_LAMPS = 1
const FEWEST_LAMPS = 5
const RACE_FLAGS: readonly SetFlag[] = ['blue', 'yellow', 'safetycar', 'chequer', 'red']

function drawn(id: StripItemId, scheme: Scheme, lamps: number): LayerParts {
  const item = STRIP_ITEMS.find((entry) => entry.id === id && entry.group !== 'flags')
  return item ? item.build(scheme, lamps) : layers()
}

function part(
  id: string,
  item: StripItemId,
  scenes: readonly SceneId[],
  more: Pick<SetPart, 'base'> = {}
): SetPart {
  return {
    id,
    name: t(`modules.library.strip.${item}.name`),
    scenes,
    build: (scheme, { lamps }) => drawn(item, scheme, lamps),
    ...more
  }
}

function revs(item: StripItemId): SetPart {
  return {
    ...part('revs', item, ['gear'], { base: true }),
    name: t('modules.library.sets.parts.revBar')
  }
}

function idle(item: StripItemId): SetPart {
  return { ...part('idle', item, ['idle']), name: t('modules.library.sets.parts.idle') }
}

const wholeStrip: FlagBuild = (flag, look, { lamps, shared }) =>
  stripFlagLook(flag, look, lamps, shared ? SIDE : 0)

function flags(first: readonly SetFlag[], build: FlagBuild = wholeStrip): SetPart {
  return {
    id: FLAGS_PART,
    name: t('modules.library.groups.flags'),
    scenes: [],
    flags: first,
    build: (_scheme, context) =>
      joinedApart(
        ...FLAG_STACK.filter(context.flag).map((flag) => build(flag, context.look(flag), context))
      )
  }
}

const lowFuel = part('lowfuel', 'lowFuel', ['fuel'])
const pitNow = part('pitnow', 'pitNow', ['pitnow'])
const limiter = part('limiter', 'limiter', ['limiter'])

const revsBetweenSides: SetPart = {
  ...revs('classic'),
  build: (scheme, { lamps }) =>
    placedOnStrip(
      (count) => drawn('classic', scheme, count),
      { runs: [{ from: SIDE, count: lamps - SIDE * 2 }], together: true },
      lamps
    )
}

function sideFlicker(id: string, color: RgbColor, binding: string, lamps: number): LedEffect {
  const flicker = { span: 2, hold_ms: 200 }
  return motion(id, 'theater', color, 160, flicker, COVER, rowEnds(lamps, SIDE), whenOn(binding))
}

const sideAids: SetPart = {
  ...part('aids', 'absAndTc', ['brake', 'traction']),
  build: ({ hot, grip }, { lamps }) =>
    layers(
      sideFlicker('ABS', hot, 'vehicle.aids.abs_active', lamps),
      sideFlicker('Traction', grip, 'vehicle.aids.traction_control_active', lamps)
    )
}

const sideSpotter: SetPart = {
  ...part('spotter', 'spotter', ['carOnLeft']),
  build: (scheme, { lamps, shared }) => endsOfStrip(scheme, lamps, shared ? CAR_LAMPS : SIDE)
}

const onSides: FlagBuild = (flag, look, { lamps, shared }) =>
  shared ? sideFlagLook(flag, look, lamps, SIDE) : stripFlagLook(flag, look, lamps, 0)

function stripSet(
  id: NamedId<'modules.library.sets'>,
  parts: readonly SetPart[],
  tour: readonly SceneId[],
  fewestLamps = FEWEST_LAMPS
): LampSet {
  return {
    id,
    kind: 'strip',
    name: t(`modules.library.sets.${id}.name`),
    note: t(`modules.library.sets.${id}.note`),
    parts,
    tour,
    fewestLamps
  }
}

export const STRIP_SETS: readonly LampSet[] = [
  stripSet(
    'line',
    [revs('classic'), lowFuel, pitNow, limiter, flags(RACE_FLAGS), idle('aurora')],
    ['gear', 'yellow', 'blue', 'fuel', 'limiter', 'chequer', 'idle']
  ),
  stripSet(
    'sides',
    [
      revsBetweenSides,
      sideAids,
      sideSpotter,
      lowFuel,
      pitNow,
      limiter,
      flags(['green', 'white', ...RACE_FLAGS], onSides),
      idle('pitrigWave')
    ],
    [
      'gear', 'brake', 'traction', 'carOnLeft', 'yellow', 'blue', 'limiter', 'chequer', 'idle'
    ],
    SIDE * 2 + 1
  ),
  stripSet(
    'flagline',
    [flags(COMMON_FLAGS), part('spotter', 'spotter', ['carOnLeft']), idle('rainbow')],
    ['yellow', 'dyellow', 'blue', 'carOnLeft', 'sectors', 'safetycar', 'red', 'chequer', 'idle']
  ),
  stripSet(
    'formulaline',
    [
      revs('formula'),
      part('boost', 'boost', ['boost']),
      part('drs', 'drs', ['drs']),
      limiter,
      flags(['blue', 'yellow', 'chequer', 'red']),
      idle('scanner')
    ],
    ['gear', 'drs', 'boost', 'yellow', 'limiter', 'chequer', 'idle']
  ),
  stripSet(
    'pedals',
    [
      part('pedals', 'both', ['pedals'], { base: true }),
      part('aids', 'absAndTc', ['brake', 'traction']),
      limiter,
      idle('comets')
    ],
    ['pedals', 'brake', 'traction', 'limiter', 'idle']
  ),
  stripSet(
    'time',
    [
      part('delta', 'delta', ['delta'], { base: true }),
      part('badlap', 'badLap', ['badlap']),
      flags(['yellow', 'chequer']),
      idle('breath')
    ],
    ['delta', 'badlap', 'yellow', 'chequer', 'idle']
  ),
  stripSet(
    'room',
    [
      part('heat', 'overheat', ['heat']),
      part('rain', 'rain', ['rain']),
      flags(RACE_FLAGS),
      idle('aurora')
    ],
    ['yellow', 'rain', 'blue', 'safetycar', 'chequer', 'idle']
  )
]
