import { GEAR, SHIFT_PERCENT, SHIFT_PROGRESS } from '../../demo-values'
import type { LampStage } from '../../play/lamp-stage'
import type { LampStory } from '../../play/lamp-story'

export const TOP_LEVEL = 105
const FIRST_LEVEL = 72
const LIMIT = 100
const ROUND_SECONDS = 5
const RISE_SECONDS = 3.7
const LIMIT_SECONDS = 4.6
const BEND = 1.1
const LONGEST_BLINK_SECONDS = 0.64
const SHOWN_GEAR = 4

export class BarPlayback {
  private playing = true
  private held = FIRST_LEVEL
  private from = 0

  constructor(private readonly stage: LampStage) {}

  get isPlaying(): boolean {
    return this.playing
  }

  readonly story: LampStory = {
    heldSeconds: LONGEST_BLINK_SECONDS,
    at: (seconds) => {
      const level = this.levelAt(seconds)
      return {
        idle: false,
        values: {
          [SHIFT_PROGRESS]: Math.min(level, LIMIT),
          [SHIFT_PERCENT]: level > LIMIT ? 101 : 60,
          [GEAR]: SHOWN_GEAR
        }
      }
    }
  }

  levelAt(seconds: number): number {
    if (!this.playing || !this.stage.moving) return this.held
    const passed = seconds - this.from
    const at = ((passed % ROUND_SECONDS) + ROUND_SECONDS) % ROUND_SECONDS
    if (at < RISE_SECONDS) return (at / RISE_SECONDS) ** BEND * LIMIT
    return at < LIMIT_SECONDS ? TOP_LEVEL : 0
  }

  hold(level: number): void {
    this.held = level
    this.playing = false
    this.stage.redraw()
  }

  toggle(): void {
    const now = this.stage.clockMs / 1000
    this.held = this.levelAt(now)
    this.playing = !this.playing
    const risen = this.held > LIMIT ? 0 : (this.held / LIMIT) ** (1 / BEND) * RISE_SECONDS
    this.from = now - risen
    this.stage.redraw()
  }
}
