import type { Demo, DemoValues } from '../library-types'
import type { Scene } from '../sets/scenes'

export interface LampStory {
  at: Demo
  beginsAt?: (seconds: number) => number
  heldSeconds?: number
}

const ROUND_SECONDS = 5
const HALF_BEAT_SECONDS = 0.25
const JUST_AFTER = 0.01

export function changingStory(demo: Demo): LampStory {
  return { at: demo, beginsAt: () => 0 }
}

export function beatingStory(demo: Demo, late: boolean): LampStory {
  const shift = late ? HALF_BEAT_SECONDS : 0
  return {
    at: (seconds) => demo(seconds - shift + ROUND_SECONDS),
    beginsAt: (seconds) => Math.floor((seconds - shift) / ROUND_SECONDS) * ROUND_SECONDS + shift
  }
}

export function openingValues(story: LampStory, begins: number): DemoValues {
  return story.at(begins + JUST_AFTER)
}

export interface ShownScene {
  scene: Scene
  seconds: number
}

export function sceneAt(scenes: readonly Scene[], seconds: number): ShownScene | undefined {
  const total = scenes.reduce((sum, scene) => sum + scene.seconds, 0)
  if (total === 0) return undefined
  let left = ((seconds % total) + total) % total
  for (const scene of scenes) {
    if (left < scene.seconds) return { scene, seconds: left }
    left -= scene.seconds
  }
  return undefined
}

export function sceneStory(scenes: readonly Scene[], from = 0): LampStory {
  return {
    at: (seconds) => {
      const shown = sceneAt(scenes, seconds - from)
      return shown ? shown.scene.values(shown.seconds) : {}
    }
  }
}
