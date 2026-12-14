import { Plus, Route } from 'lucide-react'

import {
  LED_SEGMENT_DIRECTION_VALUES,
  MAXIMUM_LED_SEGMENTS,
  type HardwareDeviceConfiguration,
  type LedSegmentConfiguration
} from '@shared/configuration-schema'
import { segmentBoundsOf, stripLayout } from '@shared/led-render'
import { Button } from '@/components/ui/button'
import { Group } from '@/features/configuration/inspector/Group'
import { PropertyRow } from '@/features/configuration/inspector/PropertyRow'
import { Hint, NumberInput, SelectInput } from '@/features/configuration/inspector/fields'
import { RemoveButton } from '../RemoveButton'
import { t } from '@shared/ui-text'
import { limitsOf } from '../field-limits'
import { carryGeometry, drawnOf, mutateDevice } from '../modules-document'

const CELL = 22
const LAMP = 16
const SEGMENT_FIELDS = 'LedSegmentConfiguration'

function lastRunOf(device: HardwareDeviceConfiguration): LedSegmentConfiguration {
  const runs = device.segments ?? []
  return runs.at(-1) ?? { count: device.count ?? 1, direction: 'right' }
}

function splitBlock(device: HardwareDeviceConfiguration): string | undefined {
  if ((lastRunOf(device).count ?? 1) < 2) return t('modules.segmentEditor.oneLampCannotSplit')
  if ((device.segments ?? []).length >= MAXIMUM_LED_SEGMENTS) {
    return t('modules.segmentEditor.anArrangementHoldsAtMost', { mAXIMUM_LED_SEGMENTS: MAXIMUM_LED_SEGMENTS })
  }
  return undefined
}

function splitLastRun(device: HardwareDeviceConfiguration): (list: LedSegmentConfiguration[]) => void {
  return (list) => {
    const last = lastRunOf(device)
    const count = last.count ?? 1
    const first = Math.ceil(count / 2)
    const direction = last.direction ?? 'right'
    list.splice(Math.max(list.length - 1, 0), 1, { count: first, direction }, { count: count - first, direction })
  }
}

function ArrangementMap({
  device
}: {
  device: HardwareDeviceConfiguration
}): React.JSX.Element | null {
  const layout = stripLayout(device)
  if (!layout) return null
  const bounds = segmentBoundsOf(device)
  const runOf = (lamp: number): number =>
    Math.max(
      0,
      bounds.findIndex((run) => lamp >= run.start && lamp <= run.end)
    )
  const numbered = new Set<number>()
  for (const run of bounds) {
    numbered.add(run.start)
    numbered.add(run.end)
  }
  return (
    <div className="max-w-full overflow-auto">
      <div
        className="relative rounded border border-white/10 bg-black/40"
        style={{
          width: layout.width * CELL + (CELL - LAMP),
          height: layout.height * CELL + (CELL - LAMP)
        }}
      >
        {layout.positions.map((at, lamp) => (
          <span
            key={lamp}
            title={t('modules.devicePreview.lampNumber', { number: lamp + 1 })}
            className={`absolute flex items-center justify-center rounded-full text-[8px] leading-none ring-1 ring-inset ring-white/15 ${
              runOf(lamp) % 2 === 0 ? 'bg-white/15' : 'bg-sky-400/25'
            } ${numbered.has(lamp) ? 'font-semibold text-white' : 'text-transparent'}`}
            style={{
              width: LAMP,
              height: LAMP,
              left: at.x * CELL + (CELL - LAMP) / 2,
              top: at.y * CELL + (CELL - LAMP) / 2
            }}
          >
            {lamp + 1}
          </span>
        ))}
      </div>
    </div>
  )
}

export function SegmentEditor({
  index,
  device
}: {
  index: number
  device: HardwareDeviceConfiguration
}): React.JSX.Element {
  const runs = device.segments ?? []
  const blocked = splitBlock(device)

  const apply = (mutate: (next: LedSegmentConfiguration[]) => void): void =>
    mutateDevice(index, (next) => {
      const before = drawnOf(next)
      const list = [...(next.segments ?? [])]
      mutate(list)
      if (list.length === 0) {
        delete next.segments
        return
      }
      next.segments = list
      next.count = list.reduce((total, run) => total + Math.max(1, run.count ?? 1), 0)
      carryGeometry(next, before, 0)
    })

  return (
    <Group
      id="LedStripArrangement"
      title={t('modules.segmentEditor.arrangement')}
      icon={Route}
      hint={t('modules.hints.device.segments')}
      summary={runs.length === 0 ? t('modules.segmentEditor.straightLine') : t('modules.segmentEditor.lengthRunS', { length: runs.length })}
      defaultOpen
    >
      {runs.length === 0 ? (
        <Hint>
          {t('modules.segmentEditor.drawnAsAStraightLine')}</Hint>
      ) : (
        <>
          {runs.map((run, position) => (
            <PropertyRow key={position} label={t('modules.segmentEditor.runNumber', { number: position + 1 })}>
              <div className="flex items-center gap-1">
                <NumberInput
                  title={t('modules.segmentEditor.lampsInThisRun')}
                  value={run.count ?? 1}
                  {...limitsOf(SEGMENT_FIELDS, 'count')}
                  onChange={(count) =>
                    apply((list) => {
                      list[position] = { ...list[position], count }
                    })
                  }
                />
                <SelectInput
                  value={run.direction ?? 'right'}
                  options={LED_SEGMENT_DIRECTION_VALUES}
                  onChange={(direction) =>
                    apply((list) => {
                      list[position] = { ...list[position], direction }
                    })
                  }
                />
                <RemoveButton
                  label={t('modules.segmentEditor.removeRunNumber', { number: position + 1 })}
                  onClick={() =>
                    apply((list) => {
                      list.splice(position, 1)
                    })
                  }
                />
              </div>
            </PropertyRow>
          ))}
          <ArrangementMap device={device} />
        </>
      )}
      <Button
        variant="outline"
        className="h-7 gap-1"
        disabled={blocked !== undefined}
        onClick={() => apply(splitLastRun(device))}
      >
        <Plus className="size-3.5" aria-hidden="true" /> {t('modules.segmentEditor.addRun')}
      </Button>
      <p className="min-h-4 text-xs text-muted-foreground" role="status">{blocked}</p>
    </Group>
  )
}
