import {
  MAXIMUM_CONTROL_BINDINGS,
  type ControlBinding,
  type ControlsConfiguration
} from '@shared/configuration-schema'
import { arrayOf } from '@shared/configuration-access'
import { actionsFor } from '@shared/control-actions'
import { BOARD_PROFILES, type DeviceConfiguration, type PitrigBoardId } from '@shared/device'
import { slotChoicesOf, screenIdsOf } from '@/features/configuration/dashboard-editor'

function applies(
  binding: ControlBinding,
  actions: ReadonlySet<string>,
  screens: ReadonlySet<string>,
  pages: ReadonlyMap<string, number>
): boolean {
  if (!actions.has(binding.action ?? 'next_screen')) return false
  if (binding.screen !== undefined && !screens.has(binding.screen)) return false
  if (binding.slot === undefined) return true
  const count = pages.get(binding.slot)
  return count !== undefined && (binding.page ?? 1) <= count
}

export function carryControls(
  previous: DeviceConfiguration,
  next: DeviceConfiguration
): DeviceConfiguration {
  const before = previous.dashboard?.controls
  if (!before) return next
  const after: ControlsConfiguration = next.dashboard?.controls ?? {}
  const display = Boolean(next.board && BOARD_PROFILES[next.board as PitrigBoardId]?.display)
  const actions = new Set<string>(actionsFor(display))
  const screens = new Set(screenIdsOf(next))
  const pages = new Map(slotChoicesOf(next).map((slot) => [slot.id, slot.pages]))
  const carried: ControlsConfiguration = { ...after }
  if (arrayOf(after.bindings).length === 0) {
    const bindings = arrayOf(before.bindings)
      .filter((binding) => applies(binding, actions, screens, pages))
      .slice(0, MAXIMUM_CONTROL_BINDINGS)
    if (bindings.length > 0) carried.bindings = bindings.map((binding) => ({ ...binding }))
  }
  if (!after.switch?.slot && before.switch?.slot && pages.has(before.switch.slot)) {
    carried.switch = { slot: before.switch.slot }
  }
  if (carried.bindings === after.bindings && carried.switch === after.switch) return next
  return { ...next, dashboard: { ...next.dashboard, controls: carried } }
}
