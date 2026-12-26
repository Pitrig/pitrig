import { useEffect } from 'react'
import { create } from 'zustand'

import { calledProfile, followedProfile, profileCount, type ActiveProfile } from '@shared/led-profiles'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { useBridgeStore } from '@/features/telemetry/bridge-store'

const NOT_CHOSEN: ActiveProfile = { number: 0, told: 0 }

export interface ProfileView extends ActiveProfile {
  origin?: symbol
}

export const useProfileView = create<ProfileView>(() => NOT_CHOSEN)

function viewIn(origin: symbol, view: ProfileView): ActiveProfile {
  return view.origin === origin ? view : NOT_CHOSEN
}

function changeView(change: (active: ActiveProfile) => ActiveProfile): void {
  const { modulesOrigin: origin } = useDraftStore.getState()
  useProfileView.setState((view) => ({ ...change(viewIn(origin, view)), origin }))
}

export function showProfile(number: number): void {
  changeView(({ told }) => ({ number, told }))
}

export function followOrder(order: readonly number[]): void {
  const placeOf = (number: number): number => order.indexOf(number) + 1
  changeView(({ number, told }) => ({ number: placeOf(number), told: placeOf(told) }))
}

export function useShownProfile(): number {
  const settings = useDraftStore((state) => state.draft?.led_profiles)
  const origin = useDraftStore((state) => state.modulesOrigin)
  const number = useProfileView((view) => viewIn(origin, view).number)
  return Math.max(1, Math.min(number || (settings?.fallback ?? 1), profileCount(settings)))
}

export function useFollowedProfile(): void {
  const settings = useDraftStore((state) => state.draft?.led_profiles)
  const origin = useDraftStore((state) => state.modulesOrigin)
  const wanted = useBridgeStore(({ status: { plugin } }) =>
    calledProfile(settings, plugin?.game ?? '', plugin?.car ?? '')
  )
  useEffect(() => {
    changeView((active) => followedProfile(active, settings, wanted))
  }, [settings, origin, wanted])
}
