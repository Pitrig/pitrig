import { useMemo } from 'react'

import { SCHEMES, type SchemeId } from '../../color-schemes'
import type { LampSize } from '../../play/lamp-player'
import type { LampStory } from '../../play/lamp-story'
import { LampView } from '../../play/LampView'
import { barWithGear } from '../../rev-bar/bar-items'
import { barLayers } from '../../rev-bar/bar-layers'
import type { RevBar } from '../../rev-bar/rev-bar'
import { RadioTile } from '../RadioTile'

export const BAR_TILES = 'grid grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] gap-1'

export interface BarPicture {
  scheme: SchemeId
  size: LampSize
  story: LampStory
}

export function BarTile({
  picture,
  group,
  label,
  bar,
  withGear,
  checked,
  onChoose
}: {
  picture: BarPicture
  group: string
  label: string
  bar: RevBar
  withGear?: boolean
  checked: boolean
  onChoose: () => void
}): React.JSX.Element {
  const { scheme, size, story } = picture
  const parts = useMemo(
    () => (withGear ? barWithGear : barLayers)(bar, SCHEMES[scheme], size),
    [bar, scheme, size, withGear]
  )
  return (
    <RadioTile group={group} label={label} checked={checked} onChoose={onChoose}>
      <LampView parts={parts} size={size} story={story} />
    </RadioTile>
  )
}
