import type { LedEffect, LedGroup } from '@shared/configuration-schema'
import type { DeviceConfiguration } from '@shared/device'
import { t } from '@shared/ui-text'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { mutateDevice, mutateModules } from '../modules-document'
import { useModulesStore } from '../modules-store'
import { joined, movedRun, movedTo, parted, stepped } from './group-moves'
import {
  freeGroupName,
  groupsLeft,
  hasRoomForGroup,
  keepGroup,
  NEW_GROUP,
  trimmedGroupName,
  type GroupChoice
} from './group-names'
import { groupKey, type LayerSection } from './layer-sections'

function layersIn(configuration: DeviceConfiguration, group: string): LedEffect[] {
  return (configuration.hardware ?? []).flatMap(({ effects = [] }) =>
    effects.filter((effect) => effect.group === group)
  )
}

export function namedGroup(
  choice: GroupChoice,
  name: string,
  output = -1,
  removed: readonly number[] = []
): GroupChoice {
  if (choice !== NEW_GROUP) return choice
  const { draft } = useDraftStore.getState()
  const groups = draft ? groupsLeft(draft, output, removed) : []
  return hasRoomForGroup(groups) ? freeGroupName(groups, name) : undefined
}

export function putInGroup(output: number, indices: readonly number[], choice: GroupChoice): void {
  const group = namedGroup(choice, t('modules.layerGroups.group'))
  let picked: readonly number[] = []
  mutateModules((configuration) => {
    const device = configuration.hardware?.[output]
    if (!device) return
    const effects = device.effects ?? []
    const next = group ? joined(effects, indices, group) : parted(effects, indices)
    device.effects = next.effects
    picked = next.picked
    if (group) keepGroup(configuration, group)
  })
  const store = useModulesStore.getState()
  store.clearPreview(output)
  if (choice === NEW_GROUP) store.selectGroup(group)
  else store.pickEffects(picked)
}

export function changeGroup(id: string, change: (group: LedGroup) => void): void {
  mutateModules((configuration) => {
    const group = configuration.led_groups?.find((entry) => entry.id === id)
    if (group) change(group)
  })
}

export function switchGroup(id: string, on: boolean): void {
  changeGroup(id, (group) => {
    if (on) delete group.enabled
    else group.enabled = false
  })
}

export function renameGroup(id: string, name: string): boolean {
  const next = trimmedGroupName(name)
  const groups = useDraftStore.getState().draft?.led_groups ?? []
  if (!next || groups.some((group) => group.id === next)) return false
  mutateModules((configuration) => {
    for (const group of configuration.led_groups ?? []) if (group.id === id) group.id = next
    for (const effect of layersIn(configuration, id)) effect.group = next
  })
  const store = useModulesStore.getState()
  store.renameFolded(groupKey(id), groupKey(next))
  store.selectGroup(next)
  return true
}

export function ungroup(id: string): void {
  mutateModules((configuration) => {
    for (const effect of layersIn(configuration, id)) delete effect.group
  })
  useModulesStore.getState().selectEffect(-1)
}

export function moveLayer(output: number, from: number, to: number): void {
  mutateDevice(output, (device) => {
    device.effects = movedTo(device.effects ?? [], from, to)
  })
}

export function stepLayer(output: number, from: number, step: 1 | -1): number {
  let at = from
  mutateDevice(output, (device) => {
    const next = stepped(device.effects ?? [], from, step)
    device.effects = next.effects
    at = next.at
  })
  return at
}

export function moveSection(
  output: number,
  sections: readonly LayerSection[],
  at: number,
  step: 1 | -1
): void {
  const section = sections[at]
  const met = sections[at + step]
  if (!section || !met) return
  const before = step < 0 ? (met.indices[0] ?? 0) : (met.indices.at(-1) ?? 0) + 1
  mutateDevice(output, (device) => {
    device.effects = movedRun(device.effects ?? [], section.indices, before)
  })
  const store = useModulesStore.getState()
  store.clearPreview(output)
  store.selectGroup(section.group)
}
