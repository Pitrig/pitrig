import { MAXIMUM_LED_EFFECTS, MAXIMUM_LED_SPRITES } from '@shared/configuration-schema'
import type { Scheme } from '../color-schemes'
import { lookOf, SET_FLAGS, type SetFlag, type SetLook } from '../flag-looks'
import type { LayerParts, PanelSize } from '../library-types'
import { joinedApart } from '../merge-pictures'
import { placedOnPanel, type PanelPlace } from '../place/panel-place'
import { placedOnStrip, type StripPlace } from '../place/strip-place'
import type { RevBar } from '../rev-bar/rev-bar'
import { withDrawnIcons } from '../set-icons'
import type { SceneId } from './scenes'
import { FLAGS_PART, type LampSet, type SetChoice } from './set-types'

export type SetLooks = Readonly<Record<SetFlag, SetLook>>

export interface SetFrame {
  lamps: number
  panel: PanelSize
  place?: PanelPlace
  onto?: PanelSize
  strip?: { place: StripPlace; lamps: number }
  bar: RevBar
  shared?: boolean
}

export interface SetCost {
  layers: number
  pictures: number
}

const SELDOM_SHOWN: readonly SetFlag[] = [
  'disqualified', 'furled', 'onetogreen', 'black', 'blackwhite', 'debris',
  'lastlap', 'meatball', 'sectors', 'white', 'green', 'dyellow', 'fullcourse',
  'safetycar', 'chequer', 'red', 'blue', 'yellow'
]

function eachFlag<Value>(value: (flag: SetFlag) => Value): Record<SetFlag, Value> {
  return Object.fromEntries(SET_FLAGS.map((flag) => [flag, value(flag)])) as Record<SetFlag, Value>
}

export function firstChoice({ parts }: LampSet): SetChoice {
  const flags = parts.find(({ id }) => id === FLAGS_PART)?.flags ?? []
  return {
    parts: Object.fromEntries(parts.map(({ id, off }) => [id, !off])),
    flags: eachFlag((flag) => flags.includes(flag)),
    looks: {}
  }
}

export function onlyFlag(flag: SetFlag, look: SetLook): SetChoice {
  return {
    parts: { [FLAGS_PART]: true },
    flags: eachFlag((entry) => entry === flag),
    looks: { [flag]: look }
  }
}

export function withEveryFlag(choice: SetChoice, on: boolean): SetChoice {
  return { ...choice, flags: eachFlag(() => on) }
}

export function isShared({ parts }: LampSet, choice: SetChoice): boolean {
  return parts.some(({ id, base }) => base && choice.parts[id])
}

export function costOf({ effects, sprites = [] }: LayerParts): SetCost {
  return { layers: effects.length, pictures: sprites.length }
}

export function withinLimits({ layers, pictures }: SetCost): boolean {
  return layers <= MAXIMUM_LED_EFFECTS && pictures <= MAXIMUM_LED_SPRITES
}

export function drawnSet(
  set: LampSet,
  scheme: Scheme,
  choice: SetChoice,
  looks: SetLooks,
  frame: SetFrame
): LayerParts {
  const { panel, bar, place, onto, strip, shared = isShared(set, choice) } = frame
  const drawn = (lamps: number): LayerParts =>
    joinedApart(
      ...set.parts
        .filter(({ id }) => choice.parts[id])
        .map((part) =>
          part.build(scheme, {
            lamps,
            panel,
            bar,
            shared,
            has: (id) => Boolean(choice.parts[id]),
            flag: (flag) => choice.flags[flag],
            look: (flag) => looks[flag]
          })
        )
    )
  if (strip) return placedOnStrip(drawn, strip.place, strip.lamps)
  if (set.kind === 'strip') return drawn(frame.lamps)
  const icons = withDrawnIcons(drawn(0), scheme, panel)
  return place && onto ? placedOnPanel(icons, onto, place) : icons
}

export function simplerLooks(
  set: LampSet,
  scheme: Scheme,
  choice: SetChoice,
  looks: SetLooks,
  frame: SetFrame,
  mayChange: (flag: SetFlag) => boolean
): SetLooks {
  let next: SetLooks = looks
  const classic = (flag: SetFlag): SetLook => lookOf(set.kind, flag, 'classic')
  const costWith = (tried: SetLooks): SetCost =>
    costOf(drawnSet(set, scheme, choice, tried, frame))
  let now = costWith(next)
  const simplify = (flags: readonly SetFlag[]): void => {
    if (withinLimits(now)) return
    const tried = { ...next, ...Object.fromEntries(flags.map((flag) => [flag, classic(flag)])) }
    const after = costWith(tried)
    const fewerLayers = now.layers > MAXIMUM_LED_EFFECTS && after.layers < now.layers
    const fewerPictures = now.pictures > MAXIMUM_LED_SPRITES && after.pictures < now.pictures
    if (!fewerLayers && !fewerPictures) return
    next = tried
    now = after
  }
  const open = (): SetFlag[] =>
    SELDOM_SHOWN.filter(
      (flag) =>
        choice.parts[FLAGS_PART] &&
        choice.flags[flag] &&
        mayChange(flag) &&
        next[flag] !== classic(flag)
    )
  for (const flag of open()) simplify([flag])
  for (const look of new Set(open().map((flag) => next[flag]))) {
    simplify(open().filter((flag) => next[flag] === look))
  }
  return next
}

export function looksIn(
  set: LampSet,
  scheme: Scheme,
  choice: SetChoice,
  frame: SetFrame
): SetLooks {
  const wanted = eachFlag((flag) => lookOf(set.kind, flag, choice.looks[flag] ?? choice.look))
  return simplerLooks(set, scheme, choice, wanted, frame, (flag) => !choice.looks[flag])
}

export function composedSet(
  set: LampSet,
  scheme: Scheme,
  choice: SetChoice,
  frame: SetFrame
): LayerParts {
  return drawnSet(set, scheme, choice, looksIn(set, scheme, choice, frame), frame)
}

export function lighterChoice(
  set: LampSet,
  scheme: Scheme,
  choice: SetChoice,
  frame: SetFrame
): SetChoice | undefined {
  const now = looksIn(set, scheme, choice, frame)
  const found = simplerLooks(set, scheme, choice, now, frame, () => true)
  if (!withinLimits(costOf(drawnSet(set, scheme, choice, found, frame)))) return undefined
  const picked = SET_FLAGS.filter((flag) => choice.looks[flag])
  return { ...choice, looks: Object.fromEntries(picked.map((flag) => [flag, found[flag]])) }
}

export function flagsOn({ parts }: LampSet, choice: SetChoice): readonly SetFlag[] {
  const shown = choice.parts[FLAGS_PART] && parts.some(({ id }) => id === FLAGS_PART)
  return shown ? SET_FLAGS.filter((flag) => choice.flags[flag]) : []
}

export function scenesOf(set: LampSet, choice: SetChoice): readonly SceneId[] {
  const live = set.parts
    .filter(({ id }) => choice.parts[id])
    .flatMap(({ id, scenes }) => (id === FLAGS_PART ? flagsOn(set, choice) : scenes))
  return [...new Set(live)]
}

export function tourOf(set: LampSet, choice: SetChoice): readonly SceneId[] {
  const live = scenesOf(set, choice)
  const tour = set.tour.filter((scene) => live.includes(scene))
  return tour.length > 0 ? tour : live
}
