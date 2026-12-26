import { createContext, useContext } from 'react'

import { LampSheets } from './lamp-sheets'

const FRAME_MS = 28
const LONGEST_STEP_MS = 100
const NEARBY = '120px'

export interface StageActor {
  play: (clockMs: number) => void
  still: (round: number) => void
}

export class LampStage {
  readonly sheets = new LampSheets()
  private readonly actors = new Map<Element, StageActor>()
  private readonly seen = new Set<Element>()
  private readonly listeners = new Set<(clockMs: number) => void>()
  private watcher: IntersectionObserver | undefined
  private frame = 0
  private last = 0
  private clock = 0
  private round = 0
  private isStale = false
  private moves = !window.matchMedia('(prefers-reduced-motion: reduce)').matches

  get clockMs(): number {
    return this.clock
  }

  get moving(): boolean {
    return this.moves
  }

  start(): () => void {
    const watcher = new IntersectionObserver((entries) => this.noticed(entries), {
      rootMargin: NEARBY
    })
    this.watcher = watcher
    for (const element of this.actors.keys()) watcher.observe(element)
    const tick = (now: number): void => {
      this.tick(now)
      this.frame = requestAnimationFrame(tick)
    }
    this.frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(this.frame)
      watcher.disconnect()
      this.watcher = undefined
      this.seen.clear()
    }
  }

  enter(element: Element, actor: StageActor): () => void {
    this.actors.set(element, actor)
    this.watcher?.observe(element)
    if (this.seen.has(element)) this.show(actor)
    return () => {
      if (this.actors.get(element) !== actor) return
      this.actors.delete(element)
      this.seen.delete(element)
      this.watcher?.unobserve(element)
    }
  }

  onTick(listener: (clockMs: number) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  setMoving(moving: boolean): void {
    this.moves = moving
    this.showSeen()
    this.tellClock()
  }

  redraw(): void {
    this.round += 1
    this.isStale = true
  }

  private showSeen(): void {
    for (const element of this.seen) {
      const actor = this.actors.get(element)
      if (actor) this.show(actor)
    }
  }

  private tellClock(): void {
    for (const listener of this.listeners) listener(this.clock)
  }

  private show(actor: StageActor): void {
    if (this.moves) actor.play(this.clock)
    else actor.still(this.round)
  }

  private noticed(entries: readonly IntersectionObserverEntry[]): void {
    for (const { target, isIntersecting } of entries) {
      const actor = this.actors.get(target)
      if (!isIntersecting || !actor) {
        this.seen.delete(target)
        continue
      }
      this.seen.add(target)
      if (!this.moves) actor.still(this.round)
    }
  }

  private tick(now: number): void {
    const passed = now - this.last
    if (passed < FRAME_MS) return
    this.last = now
    const wasStale = this.isStale
    this.isStale = false
    if (this.moves) {
      this.clock += Math.min(passed, LONGEST_STEP_MS)
      this.tellClock()
    } else if (!wasStale) {
      return
    }
    this.showSeen()
  }
}

export const LampStageContext = createContext<LampStage | null>(null)

export function useLampStage(): LampStage {
  const stage = useContext(LampStageContext)
  if (!stage) throw new Error('No lamp stage')
  return stage
}
