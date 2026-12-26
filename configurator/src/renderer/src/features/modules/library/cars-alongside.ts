import type { LedEffect, LedSpriteConfiguration } from '@shared/configuration-schema'
import { CAR_ALONGSIDE, CAR_ON_LEFT, CAR_ON_RIGHT } from '../combined-fields'
import type { Scheme } from './color-schemes'
import { GEAR, phaseOf, turned } from './demo-values'
import { COVER, fade, joined, layers, looped, motion, solid, whenOn } from './layer-parts'
import { panelItem, stripItem, type PanelItem, type StripItem } from './library-item'
import type { Demo, LayerParts } from './library-types'
import { box, smallGear } from './panel/panel-parts'
import { shaded, wave } from './picture-parts'
import { LONGEST_ROW, share, spread } from './strip-moves'
import { leftHalf, rightHalf } from './strip/strip-parts'

const LEFT = 'Car left'
const RIGHT = 'Car right'
const LEFT_EDGE = box(0, 0, 1, 7)
const RIGHT_EDGE = box(6, 0, 7, 7)
const GLOW = 'near'
const GLOW_FRAMES = 4
const GLOW_MS = 110
const FAINTEST = 0.35
const BLINK: LedEffect = { blink_ms: 300 }
const RUN_MS = 380

function glow({ near }: Scheme, width: number, height: number): LedSpriteConfiguration {
  return shaded(
    { id: GLOW, width, height, frames: GLOW_FRAMES, colors: near },
    (_x, _y, phase) => FAINTEST + (1 - FAINTEST) * wave(phase)
  )
}

function glowing(id: string, binding: string, where: LedEffect): LedEffect {
  return looped(GLOW, GLOW_MS, { id, ...COVER, ...where, ...whenOn(binding) })
}

function glowingSides(scheme: Scheme): LayerParts {
  return {
    effects: [
      glowing(LEFT, CAR_ON_LEFT, LEFT_EDGE),
      glowing(RIGHT, CAR_ON_RIGHT, RIGHT_EDGE)
    ],
    sprites: [glow(scheme, 2, 8)]
  }
}

export function blinkingSides({ near }: Scheme): LayerParts {
  const edge: LedEffect = {
    blink_ms: GLOW_FRAMES * GLOW_MS,
    background_color: fade(near, FAINTEST)
  }
  return layers(
    solid(LEFT, near, edge, LEFT_EDGE, whenOn(CAR_ON_LEFT)),
    solid(RIGHT, near, edge, RIGHT_EDGE, whenOn(CAR_ON_RIGHT))
  )
}

export function endsOfStrip(scheme: Scheme, lamps: number, size: number): LayerParts {
  return {
    effects: [
      glowing(LEFT, CAR_ON_LEFT, spread(size)),
      glowing(RIGHT, CAR_ON_RIGHT, spread(size, lamps - size))
    ],
    sprites: [glow(scheme, LONGEST_ROW, 1)]
  }
}

const passingAt: Demo = (seconds) => {
  const at = phaseOf(seconds, 6)
  return {
    [GEAR]: 4,
    [CAR_ON_LEFT]: at < 0.45 ? 1 : 0,
    [CAR_ON_RIGHT]: at > 0.4 && at < 0.9 ? 1 : 0
  }
}

function sidesAt(steps: readonly number[]): Demo {
  return (seconds) => {
    const sides = turned(steps, 1, seconds)
    return {
      [CAR_ALONGSIDE]: sides > 0 ? 1 : 0,
      [CAR_ON_LEFT]: sides & 1,
      [CAR_ON_RIGHT]: sides >> 1
    }
  }
}

export const PANEL_SPOTTERS: readonly PanelItem[] = [
  panelItem(
    'spotter',
    'near',
    (scheme) => joined(layers(smallGear(scheme)), glowingSides(scheme)),
    passingAt
  ),
  panelItem(
    'spotterCar',
    'near',
    ({ ink, near }) =>
      layers(
        solid('Own car', fade(ink, 0.75), box(3, 1, 4, 6), whenOn(CAR_ALONGSIDE)),
        solid(LEFT, near, BLINK, box(0, 1, 1, 6), whenOn(CAR_ON_LEFT)),
        solid(RIGHT, near, BLINK, box(6, 1, 7, 6), whenOn(CAR_ON_RIGHT))
      ),
    sidesAt([1, 1, 2, 2, 3, 3])
  )
]

export const STRIP_SPOTTERS: readonly StripItem[] = [
  stripItem(
    'spotter',
    'near',
    (scheme, lamps) => endsOfStrip(scheme, lamps, share(lamps, 0.28)),
    passingAt
  ),
  stripItem(
    'spotterRun',
    'near',
    ({ near }, lamps) =>
      layers(
        motion(LEFT, 'wipe', near, RUN_MS, leftHalf(lamps, true), whenOn(CAR_ON_LEFT)),
        motion(RIGHT, 'wipe', near, RUN_MS, rightHalf(lamps), whenOn(CAR_ON_RIGHT))
      ),
    sidesAt([1, 1, 0, 2, 2, 0])
  )
]
