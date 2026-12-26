import type { HardwareDeviceConfiguration } from '@shared/configuration-schema'
import type { SchemeId } from './color-schemes'
import { schemeOf } from './device-scheme'
import { useLibraryStore } from './library-store'

export function useScheme(device: HardwareDeviceConfiguration): SchemeId {
  const wanted = useLibraryStore((state) => state.scheme)
  return schemeOf(device) ?? wanted
}
