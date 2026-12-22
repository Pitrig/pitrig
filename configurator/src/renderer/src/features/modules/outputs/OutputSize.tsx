import type { HardwareDeviceConfiguration } from '@shared/configuration-schema'
import { isMatrix, lampsOf } from '@shared/led-render'
import { authored } from '@/components/form/authored'
import { NumberField, NumberInput } from '@/components/form/fields'
import { PropertyRow } from '@/components/form/PropertyRow'
import { t } from '@shared/ui-text'
import { limitsOf } from '../field-limits'
import { carryGeometry, drawnOf, mutateDevice } from '../modules-document'
import { MatrixWiring } from './MatrixWiring'

const DEVICE_FIELDS = 'HardwareDeviceConfiguration'

function resize(
  index: number,
  value: number,
  change: (device: HardwareDeviceConfiguration, value: number) => void
): void {
  if (!Number.isFinite(value)) return
  mutateDevice(index, (next) => {
    const before = drawnOf(next)
    change(next, value)
    carryGeometry(next, before, 0)
  })
}

export function OutputSize({
  index,
  device
}: {
  index: number
  device: HardwareDeviceConfiguration
}): React.JSX.Element {
  if (isMatrix(device)) {
    return (
      <>
        <MatrixSize index={index} device={device} />
        <MatrixWiring index={index} device={device} />
      </>
    )
  }
  if ((device.segments ?? []).length > 0) {
    return (
      <PropertyRow label={t('modules.outputEditor.lamps')} hint={t('modules.hints.device.count')}>
        <p className="pt-1 text-xs text-muted-foreground">
          {t('modules.outputEditor.lampsSummedOverTheRuns', { lamps: lampsOf(device) })}
        </p>
      </PropertyRow>
    )
  }
  return (
    <NumberField
      label={t('modules.outputEditor.lamps')}
      hint={t('modules.hints.device.count')}
      value={device.count ?? 1}
      {...limitsOf(DEVICE_FIELDS, 'count')}
      commitOnEnter
      modified={authored(device.count, 1)}
      onChange={(count) => resize(index, count, (next, value) => { next.count = value })}
    />
  )
}

function MatrixSize({
  index,
  device
}: {
  index: number
  device: HardwareDeviceConfiguration
}): React.JSX.Element {
  return (
    <PropertyRow label={t('modules.outputEditor.size')} hint={t('modules.hints.device.size')}>
      <div className="grid grid-cols-2 gap-1 pb-0.5 text-xs text-muted-foreground">
        <span>{t('modules.outputEditor.columns')}</span>
        <span>{t('modules.outputEditor.rows')}</span>
      </div>
      <div className="grid grid-cols-2 gap-1">
        <NumberInput
          title={t('modules.outputEditor.columns')}
          value={device.width ?? 8}
          {...limitsOf(DEVICE_FIELDS, 'width')}
          commitOnEnter
          onChange={(width) => resize(index, width, (next, value) => { next.width = value })}
        />
        <NumberInput
          title={t('modules.outputEditor.rows')}
          value={device.height ?? 8}
          {...limitsOf(DEVICE_FIELDS, 'height')}
          commitOnEnter
          onChange={(height) => resize(index, height, (next, value) => { next.height = value })}
        />
      </div>
    </PropertyRow>
  )
}
