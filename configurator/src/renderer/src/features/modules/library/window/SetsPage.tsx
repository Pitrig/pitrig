import { useMemo, useState } from 'react'

import { cn } from '@/lib/utils'
import type { HardwareDeviceConfiguration } from '@shared/configuration-schema'
import type { SchemeId } from '../color-schemes'
import type { LayerRefusal } from '../device-layers'
import { seenFromGroup } from '../group-view'
import { useLibraryStore } from '../library-store'
import { rowsOf, type LampTarget } from '../place/lamp-target'
import type { RevBar } from '../rev-bar/rev-bar'
import { setFrame, setsFor, wholeFrame } from '../sets/set-fit'
import { firstChoice } from '../sets/set-plan'
import { neededFor } from './set-reasons'
import { SetCard } from './SetCard'
import { SetEditor, type OpenedSet } from './SetEditor'
import { useBar } from './use-bar'

export function SetsPage({
  output,
  device,
  target,
  scheme,
  opened,
  onOpen,
  onEditBar,
  onRefused,
  onDone
}: {
  output: number
  device: HardwareDeviceConfiguration
  target: LampTarget
  scheme: SchemeId
  opened: OpenedSet | null
  onOpen: (set: OpenedSet | null) => void
  onEditBar: (bar: RevBar) => void
  onRefused: (refusal: LayerRefusal) => void
  onDone: (title: string) => void
}): React.JSX.Element {
  const [moved, setMoved] = useState<string>()
  const choices = useLibraryStore((state) => state.choices)
  const held = useMemo(() => seenFromGroup(device, target.group), [device, target])
  const { bar } = useBar(output, held, target.size, scheme)
  const sets = setsFor(target)
  const fresh = useMemo(() => new Map(sets.map((set) => [set.id, firstChoice(set)])), [sets])
  const chosen = sets.find(({ id }) => id === opened?.id)
  const fitting = useMemo(
    () => (chosen ? setFrame(chosen, target, bar) : undefined),
    [bar, chosen, target]
  )
  const frame = useMemo(
    () => fitting ?? (chosen ? wholeFrame(chosen, target, bar) : undefined),
    [bar, chosen, fitting, target]
  )

  const move = (id: string, set: OpenedSet | null): void => {
    setMoved(id)
    onOpen(set)
  }

  if (chosen && frame && opened) {
    return (
      <SetEditor
        output={output}
        device={device}
        target={target}
        scheme={scheme}
        set={chosen}
        frame={frame}
        needs={fitting ? undefined : neededFor(chosen, target)}
        keeping={opened.keeping}
        entered={moved === chosen.id}
        onKeeping={(keeping) => onOpen({ ...opened, keeping })}
        onBack={() => move(chosen.id, null)}
        onEditBar={() => onEditBar(bar)}
        onRefused={onRefused}
        onDone={onDone}
      />
    )
  }
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-3">
      <div
        className={cn(
          'grid gap-2',
          target.kind === 'panel'
            ? 'grid-cols-[repeat(auto-fill,minmax(12rem,1fr))]'
            : 'grid-cols-[repeat(auto-fill,minmax(20rem,1fr))]'
        )}
      >
        {sets.map((set) => (
          <SetCard
            key={set.id}
            set={set}
            choice={choices[set.id] ?? fresh.get(set.id) ?? firstChoice(set)}
            scheme={scheme}
            bar={bar}
            lamps={rowsOf(target.strip)[0] ?? 0}
            needs={setFrame(set, target, bar) ? undefined : neededFor(set, target)}
            focused={moved === set.id}
            onChoose={() => move(set.id, { id: set.id, keeping: 'keep' })}
          />
        ))}
      </div>
    </div>
  )
}
