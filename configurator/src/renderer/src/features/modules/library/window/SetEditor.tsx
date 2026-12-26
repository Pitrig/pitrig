import { useMemo, useState } from 'react'
import { ArrowLeft } from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { HardwareDeviceConfiguration } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { SCHEMES, type SchemeId } from '../color-schemes'
import { namedGroup } from '../../layers/group-commands'
import { NEW_GROUP } from '../../layers/group-names'
import { refusedChange, type LayerChange, type LayerRefusal } from '../device-layers'
import type { SetFlag } from '../flag-looks'
import { layersOfGroup } from '../group-view'
import { useLibraryStore } from '../library-store'
import type { LampTarget } from '../place/lamp-target'
import { useLampStage } from '../play/lamp-stage'
import { shownSet } from '../sets/set-fit'
import type { SceneId } from '../sets/scenes'
import {
  costOf,
  drawnSet,
  firstChoice,
  isShared,
  lighterChoice,
  looksIn,
  scenesOf,
  tourOf,
  withinLimits,
  type SetFrame
} from '../sets/set-plan'
import { FLAGS_PART, type LampSet, type SetChoice } from '../sets/set-types'
import { addition, changeDevice, refusalText, replacedBy } from './library-actions'
import type { FlagPicture } from './LookTiles'
import { Pills } from './Pills'
import { SetCost } from './SetCost'
import { SetFlags } from './SetFlags'
import { SetPreview } from './SetPreview'

interface Focus {
  scene?: SceneId
  from: number
}

type Keeping = 'keep' | 'replace'

export interface OpenedSet {
  id: string
  keeping: Keeping
}

export function SetEditor({
  output,
  device,
  target,
  scheme,
  set,
  frame,
  needs,
  keeping,
  entered,
  onKeeping,
  onBack,
  onEditBar,
  onRefused,
  onDone
}: {
  output: number
  device: HardwareDeviceConfiguration
  target: LampTarget
  scheme: SchemeId
  set: LampSet
  frame: SetFrame
  needs?: string
  keeping: Keeping
  entered: boolean
  onKeeping: (keeping: Keeping) => void
  onBack: () => void
  onEditBar: () => void
  onRefused: (refusal: LayerRefusal) => void
  onDone: (title: string) => void
}): React.JSX.Element {
  const stage = useLampStage()
  const stored = useLibraryStore((state) => state.choices[set.id])
  const choose = useLibraryStore((state) => state.choose)
  const [focus, setFocus] = useState<Focus>({ from: 0 })
  const choice = useMemo(() => stored ?? firstChoice(set), [set, stored])
  const colors = SCHEMES[scheme]
  const looks = useMemo(() => looksIn(set, colors, choice, frame), [choice, colors, frame, set])
  const parts = useMemo(
    () => drawnSet(set, colors, choice, looks, frame),
    [choice, colors, frame, looks, set]
  )
  const shown = useMemo(
    () => shownSet(set, colors, choice, frame, target, parts),
    [choice, colors, frame, parts, set, target]
  )
  const picture = useMemo(
    (): FlagPicture => ({ set, scheme, frame: { ...frame, shared: isShared(set, choice) } }),
    [choice, frame, scheme, set]
  )
  const scenes = useMemo((): readonly SceneId[] => {
    const { scene } = focus
    return scene && scenesOf(set, choice).includes(scene) ? [scene] : tourOf(set, choice)
  }, [choice, focus, set])
  const cost = useMemo(() => costOf(parts), [parts])
  const lighter = useMemo(
    () => (withinLimits(cost) ? undefined : lighterChoice(set, colors, choice, frame)),
    [choice, colors, cost, frame, set]
  )
  const { group } = target
  const held = group ? layersOfGroup(device, group) : (device.effects ?? []).map((_, at) => at)
  const change: LayerChange =
    keeping === 'replace'
      ? { added: parts, group, removed: held, inPlace: true }
      : addition(device, parts, target)
  const refusal = refusedChange(device, change)
  const warning = needs ?? (refusal && withinLimits(cost) ? refusalText(refusal) : undefined)
  const canAdd = needs === undefined && refusal === undefined && parts.effects.length > 0
  const replaced = keeping === 'keep' ? replacedBy(change) : 0

  const update = (next: SetChoice, scene?: SceneId): void => {
    choose(set.id, next)
    setFocus({ scene, from: stage.clockMs / 1000 })
  }
  const add = (): void => {
    const refused = changeDevice(output, {
      ...change,
      group: namedGroup(group, set.name, output, change.removed),
      opensGroup: group === NEW_GROUP
    })
    if (refused) onRefused(refused)
    else onDone(t('modules.library.window.added', { name: set.name }))
  }
  const partTick = (id: string, name: string, scene?: SceneId): React.JSX.Element => (
    <label className="flex min-w-0 flex-1 items-center gap-2">
      <input
        type="checkbox"
        checked={Boolean(choice.parts[id])}
        onChange={(event) =>
          update(
            { ...choice, parts: { ...choice.parts, [id]: event.target.checked } },
            event.target.checked ? scene : undefined
          )
        }
      />
      <span className="truncate">{name}</span>
    </label>
  )
  const flags = set.parts.find(({ id }) => id === FLAGS_PART)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-none items-center gap-2 px-3 pt-3">
        <Button
          variant="outline"
          className="h-7 gap-1 px-2"
          autoFocus={entered}
          onClick={onBack}
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          {t('modules.library.setWindow.back')}
        </Button>
        <h3 className="min-w-0 truncate text-sm font-semibold">{set.name}</h3>
      </div>
      <div
        className={
          set.kind === 'panel'
            ? 'flex min-h-0 flex-1 gap-4 p-3'
            : 'flex min-h-0 flex-1 flex-col gap-3 p-3'
        }
      >
        <div
          className={
            set.kind === 'panel'
              ? 'flex w-72 flex-none flex-col gap-2 overflow-y-auto'
              : 'flex flex-none flex-col gap-2'
          }
        >
          <SetPreview
            parts={shown.parts}
            size={shown.size}
            scenes={scenes}
            from={focus.from}
            label={`${set.name}. ${set.note}`}
          />
          {focus.scene ? (
            <button
              type="button"
              className="self-start rounded border px-1.5 py-0.5 hover:bg-white/5"
              onClick={() => setFocus({ from: stage.clockMs / 1000 })}
            >
              {t('modules.library.setWindow.playAll')}
            </button>
          ) : null}
          <SetCost
            kind={set.kind}
            choice={choice}
            looks={looks}
            cost={cost}
            onSimplify={lighter ? () => update(lighter) : undefined}
          />
          {held.length > 0 ? (
            <Pills
              label={
                group
                  ? t('modules.library.setWindow.presentInGroup')
                  : t('modules.library.setWindow.present')
              }
              value={keeping}
              pills={[
                { value: 'keep', label: t('modules.library.setWindow.keep') },
                { value: 'replace', label: t('modules.library.setWindow.replace') }
              ]}
              onChange={onKeeping}
            />
          ) : null}
          {replaced > 0 ? (
            <p className="text-[11px] text-muted-foreground">
              {t('modules.library.setWindow.replaces', { count: replaced })}
            </p>
          ) : null}
          {warning ? <p className="text-[11px] text-amber-300">{warning}</p> : null}
          <div className="flex gap-2">
            <Button disabled={!canAdd} onClick={add}>
              {t('modules.library.setWindow.add')}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                choose(set.id, undefined)
                setFocus({ from: stage.clockMs / 1000 })
              }}
            >
              {t('modules.library.setWindow.reset')}
            </Button>
          </div>
        </div>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto pr-1">
          <h4 className="text-xs font-medium">{t('modules.library.setWindow.shows')}</h4>
          <div className="grid grid-cols-2 gap-1">
            {set.parts
              .filter(({ id }) => id !== FLAGS_PART)
              .map(({ id, name, scenes: own, ownBar }) => (
                <div key={id} className="flex h-7 items-center gap-2">
                  {partTick(id, name, own[0])}
                  {ownBar ? (
                    <button
                      type="button"
                      className="flex-none rounded border px-1.5 py-0.5 text-[11px] hover:bg-white/5"
                      onClick={onEditBar}
                    >
                      {t('modules.library.setWindow.editBar')}
                    </button>
                  ) : null}
                </div>
              ))}
          </div>
          {flags ? (
            <div className="flex flex-col gap-2 border-t pt-3">
              <div className="flex h-6 items-center">{partTick(flags.id, flags.name)}</div>
              {choice.parts[FLAGS_PART] ? (
                <SetFlags
                  picture={picture}
                  choice={choice}
                  looks={looks}
                  onChange={(next, flag?: SetFlag) => update(next, flag)}
                />
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
