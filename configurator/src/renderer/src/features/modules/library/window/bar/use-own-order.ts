import { useState } from 'react'

import type { PanelSize } from '../../library-types'
import { stepsOf } from '../../rev-bar/bar-steps'
import { inGear } from '../../rev-bar/lamp-orders'
import {
  paintedSteps,
  sameSteps,
  withCovered,
  type Brush,
  type LampSteps
} from '../../rev-bar/own-order'
import type { RevBar } from '../../rev-bar/rev-bar'
import type { DeviceBar } from '../use-bar'

const MOST_REMEMBERED = 60

export interface OwnOrder {
  brush: Brush
  picked: number | undefined
  canUndo: boolean
  setBrush: (brush: Brush) => void
  pick: (lamp: number | undefined) => void
  takeOver: (lamp: number) => void
  paint: (lamps: readonly number[], fresh: boolean) => boolean
  edit: (work: (steps: LampSteps) => LampSteps) => void
  reverse: () => void
  undo: () => void
  forget: () => void
}

export function isUnderGear({ gear }: RevBar, { width, height }: PanelSize, lamp: number): boolean {
  return gear && inGear(lamp, width, height)
}

export function useOwnOrder({ past, latest, keep }: DeviceBar, size: PanelSize): OwnOrder {
  const [brush, setBrush] = useState<Brush>({ mirror: true, oneStep: false })
  const [picked, setPicked] = useState<number | undefined>()
  const steps = (): LampSteps => stepsOf(latest().bar, size)
  const drawn = (): LampSteps => {
    const { bar } = latest()
    return bar.order === 'own' ? bar.own : stepsOf(bar, size)
  }
  const hidden = (lamp: number): boolean => isUnderGear(latest().bar, size, lamp)
  const draw = (own: LampSteps, before?: LampSteps): void => {
    const { bar, past: held } = latest()
    const next = before ? [...held.slice(1 - MOST_REMEMBERED), before] : held
    keep({ ...bar, order: 'own', own }, next)
  }

  return {
    brush,
    picked,
    canUndo: past.length > 0,
    setBrush,
    pick: (lamp) => setPicked((now) => (now === lamp ? undefined : lamp)),
    takeOver: (lamp) => {
      const { own } = latest().bar
      const taken = steps()
      setPicked(lamp)
      draw(taken, own.length === 0 || sameSteps(own, taken) ? undefined : own)
    },
    paint: (lamps, fresh) => {
      const before = steps()
      const after = lamps.reduce(
        (now, lamp) =>
          paintedSteps(now, lamp, brush, size, fresh && now === before, hidden) ?? now,
        before
      )
      if (after === before) return false
      draw(withCovered(after, drawn(), hidden), fresh ? drawn() : undefined)
      return true
    },
    edit: (work) => {
      const before = drawn()
      const after = withCovered(work(steps()), before, hidden)
      if (!sameSteps(before, after)) draw(after, before)
    },
    reverse: () => draw([...drawn()].reverse(), drawn()),
    undo: () => {
      const { bar, past: held } = latest()
      const own = held.at(-1)
      if (!own) return
      setPicked(undefined)
      keep({ ...bar, order: 'own', own }, held.slice(0, -1))
    },
    forget: () => setPicked(undefined)
  }
}
