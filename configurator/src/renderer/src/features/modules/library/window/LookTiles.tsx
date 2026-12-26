import { useMemo } from 'react'

import { cn } from '@/lib/utils'
import { t } from '@shared/ui-text'
import { SCHEMES, type SchemeId } from '../color-schemes'
import { looksOf, type SetFlag, type SetLook } from '../flag-looks'
import { flagName, lookName } from '../flag-texts'
import type { LayerParts } from '../library-types'
import type { LampSize } from '../play/lamp-player'
import { sceneStory } from '../play/lamp-story'
import { LampView } from '../play/LampView'
import { SCENES } from '../sets/scenes'
import { drawnSet, looksIn, onlyFlag, type SetFrame } from '../sets/set-plan'
import type { LampSet } from '../sets/set-types'
import { RadioTile } from './RadioTile'

const FEW_LAMPS = 12

export interface FlagPicture {
  set: LampSet
  scheme: SchemeId
  frame: SetFrame
}

function smallFrame({ set, frame }: FlagPicture): SetFrame {
  const { panel, bar, shared } = frame
  return { panel, bar, shared, lamps: set.kind === 'strip' ? FEW_LAMPS : 0 }
}

function sizeFor({ set, frame }: FlagPicture): LampSize {
  return set.kind === 'strip'
    ? { width: FEW_LAMPS, height: 1, strip: true }
    : { ...frame.panel, strip: false }
}

function flagParts(picture: FlagPicture, flag: SetFlag, look: SetLook): LayerParts {
  const { set, scheme } = picture
  const frame = smallFrame(picture)
  const choice = onlyFlag(flag, look)
  const colors = SCHEMES[scheme]
  return drawnSet(set, colors, choice, looksIn(set, colors, choice, frame), frame)
}

export function FlagView({
  picture,
  flag,
  look
}: {
  picture: FlagPicture
  flag: SetFlag
  look: SetLook
}): React.JSX.Element {
  const parts = useMemo(() => flagParts(picture, flag, look), [flag, look, picture])
  const size = useMemo(() => sizeFor(picture), [picture])
  const story = useMemo(() => sceneStory([SCENES[flag]]), [flag])
  return <LampView parts={parts} size={size} story={story} />
}

export function LookTiles({
  picture,
  flag,
  value,
  onChange
}: {
  picture: FlagPicture
  flag: SetFlag
  value: SetLook
  onChange: (look: SetLook) => void
}): React.JSX.Element {
  const { kind } = picture.set
  return (
    <div
      role="radiogroup"
      aria-label={t('modules.library.setWindow.lookOf', { flag: flagName(flag) })}
      className={cn(
        'grid gap-1 pt-2',
        kind === 'panel'
          ? 'grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))]'
          : 'grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))]'
      )}
    >
      {looksOf(kind, flag).map((look) => (
        <RadioTile
          key={look}
          group={flag}
          label={lookName(kind, look)}
          checked={look === value}
          onChoose={() => onChange(look)}
        >
          <FlagView picture={picture} flag={flag} look={look} />
        </RadioTile>
      ))}
    </div>
  )
}
