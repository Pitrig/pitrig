import type { LedSpriteConfiguration } from '@shared/configuration-schema'
import { frameTimeOf, spriteGeometry } from '@shared/led-sprite'

export function changeFrameTimes(
  sprite: LedSpriteConfiguration,
  change: (times: number[]) => void
): void {
  const { frames } = spriteGeometry(sprite)
  const times = Array.from({ length: frames }, (_, frame) => frameTimeOf(sprite, frame))
  change(times)
  while (times.at(-1) === 0) times.pop()
  if (times.length > 0) sprite.frame_times = times.map((ms) => ({ ms }))
  else delete sprite.frame_times
}
