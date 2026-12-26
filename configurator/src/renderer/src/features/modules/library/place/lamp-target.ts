import type { HardwareDeviceConfiguration, LedPart } from '@shared/configuration-schema'
import { wholeRun } from '@shared/led-parts'
import { isMatrix, lampsOf } from '@shared/led-render'
import type { GroupChoice } from '../../layers/group-names'
import { drawnOf } from '../../modules-document'
import type { LampKind } from '../flag-looks'
import type { PanelSize } from '../library-types'
import { placesOn, type PanelPlace, type PlaceId } from './panel-place'
import { lampsIn, type StripPlace } from './strip-place'

export interface LampPlace {
  panel: PlaceId
  runs?: readonly LedPart[]
  together: boolean
  group?: GroupChoice
}

export interface LampTarget {
  kind: LampKind
  size: PanelSize
  place: PlaceId
  lamps: number
  strip: StripPlace
  inOnePiece: boolean
  group?: GroupChoice
}

export const FIRST_PLACE: LampPlace = { panel: 'whole', together: false }

export function isPanel(device: HardwareDeviceConfiguration): boolean {
  return isMatrix(device) && drawnOf(device).height > 1
}

export function targetOf(
  device: HardwareDeviceConfiguration,
  { panel, runs, together, group }: LampPlace
): LampTarget {
  const lamps = lampsOf(device)
  const kind = isPanel(device) ? 'panel' : 'strip'
  return {
    kind,
    size: drawnOf(device),
    place: panel,
    lamps,
    strip: { runs: runs ?? wholeRun(lamps), together },
    inOnePiece: kind === 'strip' && isMatrix(device),
    group
  }
}

export function placeOn(
  { size, place }: Pick<LampTarget, 'size' | 'place'>,
  anySize: boolean
): PanelPlace | undefined {
  const places = placesOn(size, anySize)
  const at = (wanted: PlaceId): PanelPlace | undefined => places.find(({ id }) => id === wanted)
  return at(place) ?? at('centre') ?? places[0]
}

export function rowsOf({ runs, together }: StripPlace): readonly number[] {
  if (together || runs.length < 2) return [lampsIn(runs)]
  return runs.map((run) => lampsIn([run]))
}
