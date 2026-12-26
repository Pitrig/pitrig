import { wholeRun } from '@shared/led-parts'
import type { Scheme } from '../color-schemes'
import type { LayerParts } from '../library-types'
import { BASIC_PANEL } from '../library-types'
import type { LampSize } from '../play/lamp-player'
import { placeOn, rowsOf, type LampTarget } from '../place/lamp-target'
import type { RevBar } from '../rev-bar/rev-bar'
import { PANEL_SETS } from './panel-sets'
import { composedSet, type SetFrame } from './set-plan'
import type { LampSet, SetChoice } from './set-types'
import { STRIP_SETS } from './strip-sets'

const FEWEST_LAMPS = 5
const MOST_SHOWN = 60

export function fewestLampsOf({ fewestLamps = FEWEST_LAMPS }: LampSet): number {
  return fewestLamps
}

export function setFrame(
  set: LampSet,
  target: LampTarget,
  bar: RevBar
): SetFrame | undefined {
  const { size, kind, strip, lamps } = target
  if (kind === 'strip') {
    const rows = rowsOf(strip)
    if (Math.min(...rows) < fewestLampsOf(set)) return undefined
    return { lamps: rows[0] ?? 0, panel: BASIC_PANEL, strip: { place: strip, lamps }, bar }
  }
  if (set.wholePanel) {
    const { width, height } = set.wholePanel
    const same = width === size.width && height === size.height
    return same ? { lamps: 0, panel: size, bar } : undefined
  }
  const place = placeOn(target, false)
  if (!place) return undefined
  if (place.id === 'whole') return { lamps: 0, panel: size, bar }
  return { lamps: 0, panel: BASIC_PANEL, place, onto: size, bar }
}

export function wholeFrame(
  set: LampSet,
  target: LampTarget,
  bar: RevBar
): SetFrame | undefined {
  const strip = { runs: wholeRun(target.lamps), together: true }
  return setFrame(set, { ...target, strip }, bar)
}

export function setsFor({ kind }: LampTarget): readonly LampSet[] {
  return kind === 'panel' ? PANEL_SETS : STRIP_SETS
}

export function shownSet(
  set: LampSet,
  scheme: Scheme,
  choice: SetChoice,
  frame: SetFrame,
  { kind, size, lamps }: LampTarget,
  placed: LayerParts
): { parts: LayerParts; size: LampSize } {
  if (kind === 'panel') return { parts: placed, size: { ...size, strip: false } }
  if (lamps <= MOST_SHOWN) {
    return { parts: placed, size: { width: lamps, height: 1, strip: true } }
  }
  const width = Math.min(frame.lamps, MOST_SHOWN)
  const parts = composedSet(set, scheme, choice, { ...frame, strip: undefined, lamps: width })
  return { parts, size: { width, height: 1, strip: true } }
}
