export const ANY_SECTOR_YELLOW = 'session.flag.sector_yellow'

export const SECTOR_YELLOWS: readonly string[] = [
  'session.flag.sector_1_yellow',
  'session.flag.sector_2_yellow',
  'session.flag.sector_3_yellow'
]

export const CAR_ALONGSIDE = 'session.spotter.either'
export const CAR_ON_LEFT = 'session.spotter.left'
export const CAR_ON_RIGHT = 'session.spotter.right'

export const COMBINED_FIELDS: Readonly<Record<string, readonly string[]>> = {
  [ANY_SECTOR_YELLOW]: SECTOR_YELLOWS,
  [CAR_ALONGSIDE]: [CAR_ON_LEFT, CAR_ON_RIGHT]
}
