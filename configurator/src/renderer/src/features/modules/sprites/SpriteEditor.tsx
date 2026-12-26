import { useEffect, useState } from 'react'
import { Brush } from 'lucide-react'

import { IMAGE_ID_CAPACITY, type HardwareDeviceConfiguration } from '@shared/configuration-schema'
import {
  frameTimeOf,
  SPRITE_DIGIT_BUDGET,
  spriteDigits,
  spriteGeometry
} from '@shared/led-sprite'
import { Group } from '@/components/form/Group'
import { IdField } from '@/components/form/fields'
import { t } from '@shared/ui-text'
import { useModulesStore } from '../modules-store'
import { SpriteCanvas } from './SpriteCanvas'
import { SpriteFrames } from './SpriteFrames'
import { SpritePalette } from './SpritePalette'
import { SpriteSize } from './SpriteSize'
import { SpriteTools } from './SpriteTools'
import { StripTimeline } from './StripTimeline'
import { renameSprite, spritesOf } from './sprite-document'

const DEFAULT_SPEED = 120

export function SpriteEditor({
  output,
  device,
  at
}: {
  output: number
  device: HardwareDeviceConfiguration
  at: number
}): React.JSX.Element | null {
  const sprite = spritesOf(device)[at]
  const frame = useModulesStore((state) => state.frame)
  const selectFrame = useModulesStore((state) => state.selectFrame)
  const ink = useModulesStore((state) => state.ink)
  const selectInk = useModulesStore((state) => state.selectInk)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(DEFAULT_SPEED)
  const [onion, setOnion] = useState(true)
  const frames = sprite ? spriteGeometry(sprite).frames : 1
  const shown = Math.min(frame, frames - 1)
  const time = sprite ? frameTimeOf(sprite, shown) : 0

  useEffect(() => {
    if (!playing || frames < 2) return undefined
    const timer = window.setTimeout(() => selectFrame((shown + 1) % frames), time || speed)
    return () => window.clearTimeout(timer)
  }, [frames, playing, selectFrame, shown, speed, time])

  if (!sprite) return null
  const { width, height } = spriteGeometry(sprite)
  const strip = device.type === 'rgb_strip'

  return (
    <Group
      id="LedSpriteEditor"
      title={sprite.id || t('modules.effectEditor.picture')}
      icon={Brush}
      summary={t('modules.spriteEditor.sizeAndFrames', { width, height, count: frames })}
      defaultOpen
    >
      <IdField
        label={t('device.infoPage.name')}
        hint={t('modules.hints.sprite.name')}
        value={sprite.id}
        capacity={IMAGE_ID_CAPACITY}
        onCommit={(name) => renameSprite(output, device, at, name)}
      />
      <SpriteSize output={output} at={at} device={device} sprite={sprite} />
      <SpritePalette output={output} at={at} sprite={sprite} ink={ink} onPick={selectInk} />
      <SpriteTools
        output={output}
        at={at}
        device={device}
        sprite={sprite}
        frame={shown}
        speed={speed}
        onion={onion}
        onSpeed={setSpeed}
        onOnion={setOnion}
      />
      {strip ? (
        <StripTimeline
          output={output}
          at={at}
          sprite={sprite}
          frame={shown}
          ink={ink}
          onSelect={(next) => {
            setPlaying(false)
            selectFrame(next)
          }}
        />
      ) : (
        <SpriteCanvas
          output={output}
          at={at}
          sprite={sprite}
          frame={shown}
          ink={ink}
          onion={onion}
        />
      )}
      <SpriteFrames
        output={output}
        at={at}
        sprite={sprite}
        frame={shown}
        playing={playing}
        onSelect={(next) => {
          setPlaying(false)
          selectFrame(next)
        }}
        onPlay={() => setPlaying(!playing)}
        onHold={() => setPlaying(false)}
      />
      <p className="text-[10px] text-muted-foreground">
        {t('modules.spriteEditor.spriteOfSpriteDigitBudget', { sprite: spriteDigits(sprite), sPRITE_DIGIT_BUDGET: SPRITE_DIGIT_BUDGET })}
      </p>
    </Group>
  )
}
