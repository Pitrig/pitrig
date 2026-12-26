import { useCallback, useMemo } from 'react'

import { useDraftStore } from '@/features/device/draft/draft-store'
import type { HardwareDeviceConfiguration } from '@shared/configuration-schema'
import { SCHEMES, type SchemeId } from '../color-schemes'
import { useLibraryStore } from '../library-store'
import type { PanelSize } from '../library-types'
import { isPanel } from '../place/lamp-target'
import {
  barDraft,
  draftedBar,
  type BarDraft,
  type BarPlace,
  type KeptBar
} from '../rev-bar/bar-draft'
import { barSchemeOf } from '../rev-bar/bar-scheme'
import { settledBar } from '../rev-bar/bar-steps'
import type { LampSteps } from '../rev-bar/own-order'
import { BAR_PRESETS, FIRST_BAR, sameBar, type RevBar } from '../rev-bar/rev-bar'
import { hasBar, savedBar, type SavedBar } from '../rev-bar/saved-bar'

export interface DeviceBar extends KeptBar {
  saved?: SavedBar
  keep: (bar: RevBar, past?: readonly LampSteps[]) => void
  latest: () => KeptBar
}

const NO_PAST: readonly LampSteps[] = []
const FIRST_SCHEME: SchemeId = 'classic'

function savedOn(
  device: HardwareDeviceConfiguration,
  size: PanelSize,
  scheme: SchemeId
): SavedBar | undefined {
  if (!isPanel(device)) return undefined
  return savedBar(device, size, SCHEMES[barSchemeOf(device) ?? scheme])
}

function keptOn(
  draft: BarDraft | null,
  place: BarPlace,
  saved: SavedBar | undefined
): KeptBar {
  const drafted = draftedBar(draft, place)
  const bar = settledBar(drafted?.bar ?? saved?.bar ?? FIRST_BAR, place.size)
  return { bar, past: drafted?.past ?? NO_PAST }
}

function placeNow(
  output: number,
  device: HardwareDeviceConfiguration,
  size: PanelSize
): BarPlace {
  return { origin: useDraftStore.getState().modulesOrigin, output, device, size }
}

export function draftBarOn(
  output: number,
  device: HardwareDeviceConfiguration,
  size: PanelSize,
  bar: RevBar
): void {
  const { draft, draftBar } = useLibraryStore.getState()
  const place = placeNow(output, device, size)
  const { bar: before, past } = keptOn(draft, place, savedOn(device, size, FIRST_SCHEME))
  draftBar(barDraft(place, { bar: settledBar({ ...bar, own: before.own }, size), past }))
}

export function carryBar(
  output: number,
  from: HardwareDeviceConfiguration,
  to: HardwareDeviceConfiguration,
  size: PanelSize
): void {
  const { draft, draftBar } = useLibraryStore.getState()
  const drafted = draftedBar(draft, placeNow(output, from, size))
  if (drafted && !(hasBar(from) && hasBar(to))) draftBar(barDraft(placeNow(output, to, size), drafted))
}

export function leaveReadyBar(
  output: number,
  device: HardwareDeviceConfiguration,
  size: PanelSize
): void {
  const drafted = draftedBar(useLibraryStore.getState().draft, placeNow(output, device, size))
  if (!drafted || !BAR_PRESETS.some(({ bar }) => sameBar(settledBar(bar, size), drafted.bar))) return
  const saved = savedOn(device, size, FIRST_SCHEME)
  if (saved) draftBarOn(output, device, size, saved.bar)
}

export function useBar(
  output: number,
  device: HardwareDeviceConfiguration,
  size: PanelSize,
  scheme: SchemeId
): DeviceBar {
  const draft = useLibraryStore((state) => state.draft)
  const origin = useDraftStore((state) => state.modulesOrigin)
  const place = useMemo(
    (): BarPlace => ({ origin, output, device, size }),
    [device, origin, output, size]
  )
  const saved = useMemo(() => savedOn(device, size, scheme), [device, scheme, size])
  const kept = useMemo(() => keptOn(draft, place, saved), [draft, place, saved])
  const latest = useCallback(
    (): KeptBar => keptOn(useLibraryStore.getState().draft, place, saved),
    [place, saved]
  )
  const keep = useCallback(
    (bar: RevBar, past = latest().past): void =>
      useLibraryStore.getState().draftBar(barDraft(place, { bar, past })),
    [latest, place]
  )
  return { ...kept, saved, keep, latest }
}
