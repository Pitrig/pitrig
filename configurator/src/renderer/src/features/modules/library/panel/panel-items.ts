import { PANEL_SPOTTERS } from '../cars-alongside'
import { PANEL_FLAG_ITEMS } from '../flag-items'
import type { ItemGroup, PanelItem } from '../library-item'
import { BAR_ITEMS } from '../rev-bar/bar-items'
import { PANEL_START_LIGHTS } from '../start-lights'
import { AID_ITEMS } from './aid-items'
import { EVENT_ITEMS } from './event-items'
import { GEAR_ITEMS, PEDAL_ITEMS } from './gear-items'
import { IDLE_ITEMS } from './idle-items'
import { NEAR_ITEMS } from './near-items'
import { PIT_ITEMS } from './pit-items'
import { RACE_ITEMS } from './race-items'
import { SECTOR_ITEMS } from './sector-items'
import { SMALL_ITEMS } from './small-items'
import { TYRE_ITEMS } from './tyre-items'

export const PANEL_GROUPS: readonly ItemGroup[] = [
  'gear',
  'revs',
  'flags',
  'aids',
  'pit',
  'race',
  'tyres',
  'near',
  'idle'
]

export const PANEL_ITEMS: readonly PanelItem[] = [
  ...GEAR_ITEMS,
  ...PEDAL_ITEMS,
  ...BAR_ITEMS,
  ...PANEL_FLAG_ITEMS,
  PANEL_START_LIGHTS,
  ...SECTOR_ITEMS,
  ...AID_ITEMS,
  ...PIT_ITEMS,
  ...RACE_ITEMS,
  ...EVENT_ITEMS,
  ...TYRE_ITEMS,
  ...PANEL_SPOTTERS,
  ...NEAR_ITEMS,
  ...IDLE_ITEMS
]

export const SMALL_PANEL_ITEMS: readonly PanelItem[] = PANEL_GROUPS.flatMap((group) =>
  [...SMALL_ITEMS, ...PANEL_ITEMS].filter((item) => item.group === group)
)
