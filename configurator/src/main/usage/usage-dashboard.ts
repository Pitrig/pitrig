import { screensOf } from '../../shared/configuration-access'
import type { DeviceConfiguration } from '../../shared/device'
import {
  diffAgainstBase,
  hasStructuralChange,
  sameValue,
  widgetIdsOf
} from '../../shared/template-settings'

export interface StarterDashboard {
  name: string
  configuration: DeviceConfiguration
}

const SHARED_WIDGETS = 0.6

function likeness(left: Set<string>, right: Set<string>): number {
  const shared = [...left].filter((id) => right.has(id)).length
  const all = left.size + right.size - shared
  return all === 0 ? 0 : shared / all
}

function unchanged(starter: DeviceConfiguration, board: DeviceConfiguration): boolean {
  const { patches, structural } = diffAgainstBase(starter, board)
  const backgrounds = (configuration: DeviceConfiguration): unknown[] =>
    screensOf(configuration).map((screen) => screen.background_color)
  return (
    patches.length === 0 &&
    !hasStructuralChange(structural) &&
    sameValue(backgrounds(starter), backgrounds(board))
  )
}

export function dashboardOrigin(
  board: DeviceConfiguration,
  starters: readonly StarterDashboard[]
): string {
  const ids = widgetIdsOf(board)
  const closest = starters
    .map((starter) => ({ starter, share: likeness(ids, widgetIdsOf(starter.configuration)) }))
    .sort((left, right) => right.share - left.share)[0]
  if (!closest || closest.share < SHARED_WIDGETS) return 'own'
  const state = unchanged(closest.starter.configuration, board) ? 'same' : 'changed'
  return `${closest.starter.name}:${state}`
}
