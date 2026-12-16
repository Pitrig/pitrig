import { useRef, type ReactNode } from 'react'

import { PageSection } from '@/app/workspace/PageShell'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { isMatrix, lampsOf } from '@shared/led-render'
import type { HardwareDeviceConfiguration } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { fromPercent, percentValue } from './field-values'
import { deviceName } from './device-name'
import { devicesOf, mutateDevice } from './modules-document'
import { useModulesStore } from './modules-store'

const OWNER = 'HardwareDeviceConfiguration'

function BrightnessSlider({
  index,
  device
}: {
  index: number
  device: HardwareDeviceConfiguration
}): React.JSX.Element {
  const grouped = useRef(false)
  const percent = percentValue(OWNER, 'brightness', device.brightness ?? 128)
  const finish = (): void => {
    if (!grouped.current) return
    grouped.current = false
    useDraftStore.getState().endEdit()
  }
  return (
    <div className="flex min-w-0 items-center gap-2">
      <label htmlFor={`brightness-${index}`} className="flex-none text-muted-foreground">
        {t('modules.outputEditor.brightness')}
      </label>
      <input
        id={`brightness-${index}`}
        type="range"
        min={0}
        max={100}
        value={percent}
        className="h-7 min-w-0 flex-1 accent-sky-400"
        onChange={(event) => {
          if (!grouped.current) {
            grouped.current = true
            useDraftStore.getState().beginEdit()
          }
          const next = fromPercent(OWNER, 'brightness', Number(event.target.value))
          mutateDevice(index, (entry) => {
            entry.brightness = next
          })
        }}
        onPointerUp={finish}
        onKeyUp={finish}
        onBlur={finish}
      />
      <span className="w-10 flex-none text-right tabular-nums">{percent} %</span>
    </div>
  )
}

export function DeviceCard({
  index,
  device,
  children
}: {
  index: number
  device: HardwareDeviceConfiguration
  children: ReactNode
}): React.JSX.Element {
  const setDeviceView = useModulesStore((state) => state.setDeviceView)
  const matrix = isMatrix(device)
  const draft = useDraftStore((state) => state.draft)
  const name = deviceName(devicesOf(draft), index)
  const size = matrix
    ? t('modules.deviceCard.size', { width: device.width ?? 8, height: device.height ?? 8 })
    : t('modules.deviceCard.lamps', { count: lampsOf(device) })
  return (
    <PageSection
      title={name}
      description={
        <span className="block h-4 truncate" title={t('modules.ledPreview.everyLampAsTheBoard')}>
          {t('modules.deviceCard.pinAndSize', { pin: device.pin ?? '—', size })}
        </span>
      }
      actions={
        <button
          type="button"
          className="h-7 rounded-md border px-2 text-xs hover:bg-white/5"
          onClick={() => setDeviceView('wiring')}
        >
          {t('modules.deviceCard.change')}
        </button>
      }
      className="space-y-2"
    >
      {children}
      <BrightnessSlider index={index} device={device} />
    </PageSection>
  )
}
