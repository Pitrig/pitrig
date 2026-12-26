import { STRIP_SPOTTERS } from '../cars-alongside'
import { STRIP_FLAG_ITEMS } from '../flag-items'
import type { ItemGroup, StripItem } from '../library-item'
import { STRIP_START_LIGHTS } from '../start-lights'
import { AID_ITEMS } from './aid-items'
import { IDLE_ITEMS } from './idle-items'
import { NEAR_ITEMS } from './near-items'
import { PEDAL_ITEMS } from './pedal-items'
import { PIT_ITEMS } from './pit-items'
import { RACE_ITEMS } from './race-items'
import { REV_ITEMS } from './rev-items'
import { TYRE_ITEMS } from './tyre-items'

export const STRIP_GROUPS: readonly ItemGroup[] = [
  'revs',
  'flags',
  'aids',
  'pedals',
  'pit',
  'race',
  'tyres',
  'near',
  'idle'
]

export const STRIP_ITEMS: readonly StripItem[] = [
  ...REV_ITEMS,
  ...STRIP_FLAG_ITEMS,
  STRIP_START_LIGHTS,
  ...AID_ITEMS,
  ...PEDAL_ITEMS,
  ...PIT_ITEMS,
  ...RACE_ITEMS,
  ...TYRE_ITEMS,
  ...STRIP_SPOTTERS,
  ...NEAR_ITEMS,
  ...IDLE_ITEMS
]
