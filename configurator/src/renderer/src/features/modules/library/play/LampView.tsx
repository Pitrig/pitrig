import { useEffect, useRef } from 'react'

import { cn } from '@/lib/utils'
import type { LayerParts } from '../library-types'
import type { LampSize } from './lamp-player'
import { LampScreen } from './lamp-screen'
import { shapeOf } from './lamp-sheets'
import { useLampStage } from './lamp-stage'
import type { LampStory } from './lamp-story'

export function LampView({
  parts,
  size,
  story,
  label,
  className,
  onStill
}: {
  parts: LayerParts
  size: LampSize
  story: LampStory
  label?: string
  className?: string
  onStill?: (seconds: number) => void
}): React.JSX.Element {
  const stage = useLampStage()
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const element = canvas.current
    if (!element) return undefined
    let made: LampScreen | undefined
    const screen = (): LampScreen =>
      (made ??= new LampScreen(element, parts, size, story, stage.sheets))
    return stage.enter(element, {
      play: (clockMs) => screen().play(clockMs),
      still: (round) => {
        const seconds = screen().still(round)
        onStill?.(seconds)
      }
    })
  }, [onStill, parts, size, stage, story])

  return (
    <canvas
      ref={canvas}
      {...(label === undefined ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label })}
      className={cn('block w-full rounded-md', className)}
      style={{ aspectRatio: shapeOf(size) }}
    />
  )
}
