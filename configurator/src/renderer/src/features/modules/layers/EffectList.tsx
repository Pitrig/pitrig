import { useMemo, useState } from 'react'
import { Layers } from 'lucide-react'

import type { HardwareDeviceConfiguration, LedGroup } from '@shared/configuration-schema'
import { showsInProfile } from '@shared/led-profiles'
import { Group } from '@/components/form/Group'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { t } from '@shared/ui-text'
import { CopyLayersMenu } from './CopyLayersMenu'
import { EffectRow } from './EffectRow'
import { moveLayer, moveSection, stepLayer } from './group-commands'
import { GroupHeader } from './GroupHeader'
import { duplicateEffects, mergeGroups, mergeLayers, removeEffects } from './layer-commands'
import { layerName } from './layer-name'
import { sectionsOf, type LayerSection } from './layer-sections'
import { coverageOf, unionOf } from './layer-lamps'
import { layerWarnings } from './layer-warnings'
import { SectionHeader } from './SectionHeader'
import { layersOfGroup } from '../library/group-view'
import { playingLayer, useModulesStore } from '../modules-store'
import { useShownProfile } from '../profiles/profile-view'
import { ProfileBar } from '../profiles/ProfileBar'

const GROUPED = 'ml-2 border-l border-violet-500/40 pl-1'

function placeAfterMove(index: number, from: number, to: number): number {
  if (index === from) return to
  if (from < index && to >= index) return index - 1
  return from > index && to <= index ? index + 1 : index
}

function placeAfterRemoval(index: number, removed: number): number {
  if (index === removed) return -1
  return index > removed ? index - 1 : index
}

export function EffectList({
  output,
  device,
  children
}: {
  output: number
  device: HardwareDeviceConfiguration
  children?: React.ReactNode
}): React.JSX.Element {
  const effects = useMemo(() => device.effects ?? [], [device.effects])
  const picked = useModulesStore((state) => state.picked)
  const selectEffect = useModulesStore((state) => state.selectEffect)
  const pickEffect = useModulesStore((state) => state.pickEffect)
  const pickEffects = useModulesStore((state) => state.pickEffects)
  const followLayers = useModulesStore((state) => state.followLayers)
  const preview = useModulesStore((state) => state.preview)
  const togglePreview = useModulesStore((state) => state.togglePreview)
  const clearPreview = useModulesStore((state) => state.clearPreview)
  const [dragged, setDragged] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const folded = useModulesStore((state) => state.folded)
  const toggleFolded = useModulesStore((state) => state.toggleFolded)
  const groups = useDraftStore((state) => state.draft?.led_groups)
  const profiles = useDraftStore((state) => state.draft?.led_profiles?.profiles)
  const profile = useShownProfile()
  const chosen = useModulesStore((state) => state.group)
  const selectGroup = useModulesStore((state) => state.selectGroup)
  const sections = useMemo(() => sectionsOf(effects), [effects])
  const coverage = useMemo(() => coverageOf(device), [device])
  const warnings = useMemo(() => layerWarnings(device), [device])
  const mergeable = useMemo(() => mergeGroups(device), [device])

  const follow = (from: number, to: number): void => {
    followLayers((index) => placeAfterMove(index, from, to))
    clearPreview(output)
  }

  const dropOn = (from: number, to: number): void => {
    if (to === from) return
    moveLayer(output, from, to)
    follow(from, to)
  }

  const step = (from: number, by: 1 | -1): void => {
    if (effects[from + by]) follow(from, stepLayer(output, from, by))
  }

  const endDrag = (): void => {
    setDragged(null)
    setOver(null)
  }

  const groupOf = ({ group }: LayerSection): LedGroup | undefined =>
    group ? (groups?.find(({ id }) => id === group) ?? { id: group }) : undefined

  const headerOf = (section: LayerSection, at: number, isFolded: boolean): React.JSX.Element => {
    const group = groupOf(section)
    const shared = {
      device,
      section,
      folded: isFolded,
      lamps: unionOf(section.indices.map((index) => coverage[index] ?? new Set())),
      onFold: () => toggleFolded(section.key),
      onPickAll: () => pickEffects(section.indices)
    }
    if (!group) return <SectionHeader {...shared} />
    return (
      <GroupHeader
        {...shared}
        group={group}
        hiddenIn={showsInProfile(group, profile) ? undefined : profiles?.[profile - 1]?.name}
        selected={chosen === group.id}
        first={at === 0}
        last={at === sections.length - 1}
        onSelect={() => selectGroup(group.id)}
        onMove={(step) => moveSection(output, sections, at, step)}
      />
    )
  }

  const rowOf = (index: number): React.JSX.Element | null => {
    const effect = effects[index]
    if (!effect) return null
    return (
      <EffectRow
        key={index}
        device={device}
        effect={effect}
        index={index}
        position={index}
        last={index === effects.length - 1}
        selected={picked.includes(index)}
        playing={preview.some(playingLayer(output, index))}
        warnings={warnings[index] ?? []}
        lamps={coverage[index] ?? new Set()}
        onPick={(event) => {
          if (event.shiftKey) pickEffect(index, 'range')
          else if (event.metaKey || event.ctrlKey) pickEffect(index, 'toggle')
          else selectEffect(index)
        }}
        onPlay={() => togglePreview(output, index)}
        dropping={dragged !== null && over === index && dragged !== index}
        onDragStart={() => setDragged(index)}
        onDragEnd={endDrag}
        onDragOver={() => setOver(index)}
        onDrop={() => {
          if (dragged !== null) dropOn(dragged, index)
          endDrag()
        }}
        onUp={() => step(index, -1)}
        onDown={() => step(index, 1)}
        onDuplicate={() => {
          const copies = duplicateEffects(output, [index])
          if (copies[0] !== undefined) selectEffect(copies[0])
          clearPreview(output)
        }}
        onRemove={() => {
          removeEffects(output, [index])
          clearPreview(output)
          followLayers((held) => placeAfterRemoval(held, index))
        }}
      />
    )
  }

  return (
    <Group
      id={device.type === 'rgb_matrix' ? 'LedMatrixLayers' : 'LedStripLayers'}
      title={t('modules.effectList.layers')}
      icon={Layers}
      hint={t('modules.hints.effect.stack')}
      summary={t('modules.effectList.layerCount', { count: effects.length })}
      defaultOpen
    >
      <p className="pb-1 text-[10px] text-muted-foreground">
        {t('modules.effectList.allPaintedAtOnceWhere')} {t('modules.effectList.ctrlClickOrShiftClick')}
      </p>
      <div className="flex items-start gap-1 pb-1">
        <ProfileBar />
        <CopyLayersMenu
          output={output}
          device={device}
          indices={chosen === undefined ? picked : layersOfGroup(device, chosen)}
        />
      </div>
      {mergeable.length > 0 ? (
        <div className="flex items-center gap-2 rounded border border-sky-500/30! bg-sky-500/10 p-2 text-[11px] text-sky-100">
          <span className="min-w-0 flex-1">
            {t('modules.effectList.groupsDifferOnlyInLamps', { count: mergeable.length })}
          </span>
          <button
            type="button"
            title={t('modules.effectList.mergesNames', {
              names: mergeable
                .map((group) => layerName(effects[group[0] ?? 0] ?? {}, group[0] ?? 0))
                .join(', ')
            })}
            className="flex-none rounded border border-sky-500/40! px-1.5 py-0.5 hover:bg-sky-500/20"
            onClick={() => {
              mergeLayers(output, mergeable)
              clearPreview(output)
              selectEffect(-1)
            }}
          >
            {t('modules.effectList.merge')}
          </button>
        </div>
      ) : null}
      {sections.map((section, at) => {
        const isFolded = folded.has(section.key)
        const group = groupOf(section)
        const isOn = !group || ((group.enabled ?? true) && showsInProfile(group, profile))
        return (
          <div key={at}>
            {headerOf(section, at, isFolded)}
            {isFolded ? null : (
              <div className={section.group ? `${GROUPED} ${isOn ? '' : 'opacity-50'}` : undefined}>
                {section.indices.map(rowOf)}
              </div>
            )}
          </div>
        )
      })}
      {children}
    </Group>
  )
}
