import { useEffect, useMemo, useState } from 'react'

import { CONTROL } from '@/components/form/fields'
import {
  MAXIMUM_LED_PARTS,
  type HardwareDeviceConfiguration,
  type LedPart,
  type RgbColor
} from '@shared/configuration-schema'
import {
  coversWhole,
  formatLamps,
  mirroredParts,
  parseLamps,
  partLamps,
  partsFromLamps,
  wholeRun
} from '@shared/led-parts'
import { lampsOf, segmentBoundsOf } from '@shared/led-render'
import { t } from '@shared/ui-text'
import { holdsLamp, runOf, withRun, type LampRun } from '../../preview/lamp-run'
import { LampMap, type LampMark } from '../../preview/LampMap'
import type { LampPlace } from '../place/lamp-target'
import { Pills } from './Pills'

const CHIP = 'rounded border px-1.5 py-0.5 text-[10px] hover:bg-white/5'
const DARK: readonly RgbColor[] = []

type Runs = readonly LedPart[] | undefined

interface Drag {
  from: number
  to: number
  adding: boolean
}

function useRunPicking(
  chosen: ReadonlySet<number> | undefined,
  onRun: (run: LampRun, adding: boolean) => void
): {
  pending: LampRun | null
  onDown: (lamp: number, event: React.PointerEvent) => void
  onEnter: (lamp: number) => void
  onActivate: (lamp: number) => void
} {
  const [drag, setDrag] = useState<Drag | null>(null)
  useEffect(() => {
    if (!drag) return undefined
    const finish = (): void => {
      setDrag(null)
      onRun(runOf(drag.from, drag.to), drag.adding)
    }
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
    return () => {
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
    }
  }, [drag, onRun])
  const adds = (lamp: number): boolean => !chosen?.has(lamp)
  return {
    pending: drag ? runOf(drag.from, drag.to) : null,
    onDown: (lamp, event) => {
      if (event.button !== 0) return
      event.preventDefault()
      setDrag({ from: lamp, to: lamp, adding: adds(lamp) })
    },
    onEnter: (lamp) => setDrag((current) => (current ? { ...current, to: lamp } : current)),
    onActivate: (lamp) => onRun({ first: lamp, last: lamp }, adds(lamp))
  }
}

export function StripLamps({
  device,
  place,
  onChange
}: {
  device: HardwareDeviceConfiguration
  place: LampPlace
  onChange: (place: LampPlace) => void
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState<string | undefined>()
  const [crowded, setCrowded] = useState(false)
  const lamps = lampsOf(device)
  const { runs } = place
  const chosen = useMemo(() => (runs ? new Set(runs.flatMap(partLamps)) : undefined), [runs])
  const choose = (next: Runs): void => {
    setTyped(undefined)
    setCrowded(false)
    onChange({ ...place, runs: next && !coversWhole(next, lamps) ? next : undefined })
  }
  const { pending, onDown, onEnter, onActivate } = useRunPicking(chosen, (run, adding) => {
    const next = partsFromLamps(withRun(chosen ?? new Set(), run, adding), runs)
    if (next.length > MAXIMUM_LED_PARTS) setCrowded(true)
    else if (next.length > 0) choose(next)
  })
  const mark = (lamp: number): LampMark => {
    if (pending) return holdsLamp(pending, lamp) ? 'pending' : 'none'
    return chosen?.has(lamp) ? 'selected' : 'none'
  }
  const shown = formatLamps(runs ?? wholeRun(lamps))
  const invalid = typed !== undefined && parseLamps(typed, lamps) === undefined
  const noteStyle = invalid
    ? 'text-red-300'
    : crowded
      ? 'text-amber-300'
      : 'text-[11px] text-muted-foreground'

  return (
    <div className="flex flex-col gap-2 border-b px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground">{t('modules.library.place.title')}</span>
        <span className="font-medium">
          {runs
            ? t('modules.library.lamps.chosen', { lamps: shown })
            : t('modules.lampsField.wholeStrip')}
        </span>
        <button type="button" className={CHIP} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? t('modules.library.lamps.hide') : t('modules.library.lamps.choose')}
        </button>
        {runs && runs.length > 1 ? (
          <Pills
            label={t('modules.library.lamps.severalRuns')}
            value={place.together ? 'together' : 'each'}
            pills={[
              { value: 'each', label: t('modules.library.lamps.eachRun') },
              { value: 'together', label: t('modules.library.lamps.oneRow') }
            ]}
            onChange={(value) => onChange({ ...place, together: value === 'together' })}
          />
        ) : null}
      </div>
      {open ? (
        <>
          <div className="max-h-40 overflow-y-auto">
            <LampMap
              device={device}
              frame={DARK}
              mark={mark}
              onLampDown={onDown}
              onLampEnter={onEnter}
              onLampActivate={onActivate}
            />
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <input
              className={`${CONTROL} w-40! ${invalid ? 'border-red-500/60!' : ''}`}
              aria-label={t('modules.lampsField.lamps')}
              value={typed ?? shown}
              onChange={(event) => {
                const next = parseLamps(event.target.value, lamps)
                if (next) choose(next)
                setTyped(event.target.value)
              }}
              onBlur={() => setTyped(undefined)}
            />
            <button type="button" className={CHIP} onClick={() => choose(undefined)}>
              {t('modules.lampsField.wholeStrip')}
            </button>
            {segmentBoundsOf(device).map(({ start, end }, index) => (
              <button
                key={index}
                type="button"
                className={CHIP}
                onClick={() => choose([{ from: start, count: end - start + 1 }])}
              >
                {t('modules.lampsField.runNumberRange', {
                  number: index + 1,
                  from: start + 1,
                  to: end + 1
                })}
              </button>
            ))}
            <button
              type="button"
              className={CHIP}
              title={t('modules.lampsField.addsTheMirrorImage')}
              onClick={() => choose(mirroredParts(runs ?? wholeRun(lamps), lamps))}
            >
              {t('modules.lampsField.mirror')}
            </button>
          </div>
          <p className={noteStyle}>
            {invalid || crowded
              ? t('modules.lampsField.writeLampsLike', { lamps, parts: MAXIMUM_LED_PARTS })
              : t('modules.library.lamps.hint')}
          </p>
        </>
      ) : null}
    </div>
  )
}
