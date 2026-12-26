import { useState } from 'react'
import { Cable } from 'lucide-react'

import {
  LED_CHIP_VALUES,
  LED_COLOR_ORDER_VALUES,
  type HardwareDeviceConfiguration
} from '@shared/configuration-schema'
import { isMatrix, lampsOf } from '@shared/led-render'
import { authored } from '@/components/form/authored'
import { Advanced, Group } from '@/components/form/Group'
import { PropertyRow } from '@/components/form/PropertyRow'
import {
  CheckboxField,
  Hint,
  NumberField,
  SelectField,
  SelectInput,
  SliderField,
  TextField
} from '@/components/form/fields'
import { t } from '@shared/ui-text'
import { CurrentLine } from './CurrentLine'
import { limitsOf } from '../field-limits'
import { OutputSize } from './OutputSize'
import { freePins, mutateDevice } from '../modules-document'
import { WiringTest } from './WiringTest'
import { fromPercent, percentValue } from '../field-values'
import type { DeviceConfiguration } from '@shared/device'

const DEVICE_FIELDS = 'HardwareDeviceConfiguration'

export function OutputEditor({
  draft,
  index,
  device
}: {
  draft: DeviceConfiguration
  index: number
  device: HardwareDeviceConfiguration
}): React.JSX.Element {
  const lamps = lampsOf(device)
  const matrix = isMatrix(device)
  const advancedNow = authored(device.gamma, true) || authored(device.current_limit_ma, 0)
  const [seed, setSeed] = useState({ index, active: advancedNow })
  if (seed.index !== index) setSeed({ index, active: advancedNow })
  const advancedAtOpen = seed.index === index ? seed.active : advancedNow

  return (
    <Group
      id={matrix ? 'LedMatrixDevice' : 'LedStripDevice'}
      title={t('modules.outputEditor.device')}
      icon={Cable}
      summary={t('modules.outputEditor.pinPinLampsLamps', { pin: device.pin ?? '—', lamps })}
      defaultOpen
    >
      <TextField
        label={t('device.infoPage.name')}
        value={device.id ?? ''}
        onChange={(id) => mutateDevice(index, (next) => { if (id) next.id = id; else delete next.id })}
      />
      <PinField draft={draft} index={index} device={device} />
      <OutputSize index={index} device={device} />
      <SelectField
        label={t('modules.outputEditor.chip')}
        hint={t('modules.hints.output.chip')}
        value={device.chip ?? 'ws2812b'}
        options={LED_CHIP_VALUES}
        modified={authored(device.chip, 'ws2812b')}
        onChange={(chip) => mutateDevice(index, (next) => { next.chip = chip })}
      />
      <SelectField
        label={t('modules.outputEditor.colourOrder')}
        hint={t('modules.hints.output.colourOrder')}
        value={device.color_order ?? 'grb'}
        options={LED_COLOR_ORDER_VALUES}
        labelOf={(order) => order.toUpperCase()}
        modified={authored(device.color_order, 'grb')}
        onChange={(order) =>
          mutateDevice(index, (next) => {
            if (order === 'grb') delete next.color_order
            else next.color_order = order
          })
        }
      />
      <SliderField
        label={t('modules.outputEditor.brightness')}
        hint={t('modules.hints.output.brightness')}
        suffix="%"
        value={percentValue(DEVICE_FIELDS, 'brightness', device.brightness ?? 128)}
        min={0}
        max={100}
        modified={authored(device.brightness, 128)}
        onChange={(percent) =>
          mutateDevice(index, (next) => {
            next.brightness = fromPercent(DEVICE_FIELDS, 'brightness', percent)
          })
        }
      />
      <Advanced
        id={matrix ? 'LedMatrixDevice' : 'LedStripDevice'}
        active={advancedAtOpen}
      >
        <CheckboxField
          label={t('modules.outputEditor.gamma')}
          hint={t('modules.hints.output.gamma')}
          checked={device.gamma ?? true}
          modified={authored(device.gamma, true)}
          onChange={(gamma) => mutateDevice(index, (next) => { next.gamma = gamma })}
        />
        <NumberField
          label={t('modules.outputEditor.currentCap')}
          suffix="mA"
          hint={t('modules.hints.output.current')}
          value={device.current_limit_ma ?? 0}
          {...limitsOf(DEVICE_FIELDS, 'current_limit_ma')}
          modified={authored(device.current_limit_ma, 0)}
          onChange={(value) =>
            mutateDevice(index, (next) => {
              next.current_limit_ma = value
            })
          }
        />
      </Advanced>
      <CurrentLine
        index={index}
        lamps={lamps}
        brightness={device.brightness ?? 128}
        limit={device.current_limit_ma ?? 0}
      />
      <WiringTest index={index} device={device} />
    </Group>
  )
}

function PinField({
  draft,
  index,
  device
}: {
  draft: DeviceConfiguration
  index: number
  device: HardwareDeviceConfiguration
}): React.JSX.Element {
  const pins = freePins(draft, index)
  const choices = [...new Set([...(device.pin === undefined ? [] : [device.pin]), ...pins])]
    .sort((left, right) => left - right)
    .map(String)
  if (choices.length === 0) return <Hint>{t('modules.outputEditor.thisBoardPublishesNoFree')}</Hint>
  return (
    <PropertyRow label={t('modules.outputEditor.pin')} hint={t('modules.hints.output.pin')}>
      <SelectInput
        value={device.pin === undefined ? '' : String(device.pin)}
        options={device.pin === undefined ? ['', ...choices] : choices}
        onChange={(value) => {
          if (value === '') return
          mutateDevice(index, (next) => { next.pin = Number(value) })
        }}
      />
      {device.pin === undefined ? (
        <p className="pt-0.5 text-[10px] text-amber-400/80">
          {t('modules.outputEditor.noPinYetTheBoard')}</p>
      ) : null}
    </PropertyRow>
  )
}
