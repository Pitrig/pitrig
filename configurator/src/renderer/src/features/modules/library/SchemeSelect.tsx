import { Select } from '@/components/ui/select'
import type { HardwareDeviceConfiguration } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { growDevice } from '../modules-document'
import { SCHEMES, SCHEME_IDS, type Scheme, type SchemeId } from './color-schemes'
import type { LayerRefusal } from './device-layers'
import { recolour, schemeOf } from './device-scheme'
import { useLibraryStore } from './library-store'
import { useScheme } from './use-scheme'

const SHOWN_ROLES: readonly (keyof Scheme)[] = ['go', 'warn', 'stop', 'info', 'best']

export function SchemeSelect({
  output,
  device,
  onPaint,
  onRefused
}: {
  output: number
  device: HardwareDeviceConfiguration
  onPaint: () => void
  onRefused: (refusal: LayerRefusal) => void
}): React.JSX.Element {
  const scheme = useScheme(device)
  const paint = (to: SchemeId): void => {
    if (to === scheme) return
    if (schemeOf(device)) {
      if (!growDevice(output, (entry) => recolour(entry, to))) {
        onRefused('size')
        return
      }
      onPaint()
    }
    useLibraryStore.getState().keepScheme(to)
  }
  return (
    <div className="flex items-center gap-2">
      <span aria-hidden="true" className="flex gap-0.5">
        {SHOWN_ROLES.map((role) => (
          <span
            key={role}
            className="size-2.5 rounded-full border border-white/15"
            style={{ background: SCHEMES[scheme][role] }}
          />
        ))}
      </span>
      <Select
        aria-label={t('modules.library.schemes.title')}
        title={t('modules.library.schemes.hint')}
        value={scheme}
        options={SCHEME_IDS.map((id) => ({ value: id, label: t(`modules.library.schemes.${id}`) }))}
        onChange={paint}
      />
    </div>
  )
}
