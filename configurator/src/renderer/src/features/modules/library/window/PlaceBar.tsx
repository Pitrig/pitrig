import type { HardwareDeviceConfiguration } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import type { LampPlace, LampTarget } from '../place/lamp-target'
import { isSmall, placesOn } from '../place/panel-place'
import { Pills } from './Pills'
import { StripLamps } from './StripLamps'

export function PlaceBar({
  device,
  target,
  place,
  onChange
}: {
  device: HardwareDeviceConfiguration
  target: LampTarget
  place: LampPlace
  onChange: (place: LampPlace) => void
}): React.JSX.Element | null {
  if (target.kind === 'strip') {
    return <StripLamps device={device} place={place} onChange={onChange} />
  }
  if (isSmall(target.size)) {
    return (
      <p className="border-b px-3 py-2 text-[11px] text-muted-foreground">
        {t('modules.library.place.small')}
      </p>
    )
  }
  const places = placesOn(target.size, true)
  if (places.length < 2) return null
  return (
    <div className="border-b px-3 py-2">
      <Pills
        label={t('modules.library.place.title')}
        value={place.panel}
        pills={places.map(({ id }) => ({ value: id, label: t(`modules.library.place.${id}`) }))}
        onChange={(panel) => onChange({ ...place, panel })}
      />
    </div>
  )
}
