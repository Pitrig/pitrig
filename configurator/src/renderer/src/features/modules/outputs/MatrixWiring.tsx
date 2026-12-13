import {
  MATRIX_ORDER_VALUES,
  MATRIX_ORIGIN_VALUES,
  type HardwareDeviceConfiguration,
  type MatrixOrder,
  type MatrixOrigin
} from '@shared/configuration-schema'
import { PropertyRow } from '@/features/configuration/inspector/PropertyRow'
import { t } from '@shared/ui-text'
import { ChoiceGroup, type Choice } from '../ChoiceGroup'
import { carryGeometry, drawnOf, mutateDevice } from '../modules-document'
import { OrderGlyph, OriginGlyph, TurnGlyph } from './wiring-glyphs'

const TURNS = [0, 90, 180, 270] as const

const ORDER_LABELS: Record<MatrixOrder, () => string> = {
  serpentine: () => t('modules.wiring.zigzag'),
  progressive: () => t('modules.wiring.sameDirection')
}

const ORIGIN_LABELS: Record<MatrixOrigin, () => string> = {
  top_left: () => t('modules.wiring.topLeft'),
  top_right: () => t('modules.wiring.topRight'),
  bottom_left: () => t('modules.wiring.bottomLeft'),
  bottom_right: () => t('modules.wiring.bottomRight')
}

function rotateGeometry(index: number, degrees: number): void {
  mutateDevice(index, (next) => {
    const before = drawnOf(next)
    const turns = ((((degrees - (next.rotation_deg ?? 0)) / 90) % 4) + 4) % 4
    next.rotation_deg = degrees
    carryGeometry(next, before, turns)
  })
}

export function MatrixWiring({
  index,
  device
}: {
  index: number
  device: HardwareDeviceConfiguration
}): React.JSX.Element {
  const orders: Choice<MatrixOrder>[] = MATRIX_ORDER_VALUES.map((order) => ({
    value: order,
    label: ORDER_LABELS[order](),
    glyph: <OrderGlyph order={order} />
  }))
  const origins: Choice<MatrixOrigin>[] = MATRIX_ORIGIN_VALUES.map((origin) => ({
    value: origin,
    label: ORIGIN_LABELS[origin](),
    glyph: <OriginGlyph origin={origin} />
  }))
  const turns: Choice<string>[] = TURNS.map((degrees) => ({
    value: String(degrees),
    label: `${degrees}°`,
    glyph: <TurnGlyph degrees={degrees} />
  }))

  return (
    <PropertyRow label={t('modules.modulesPage.wiring')} hint={t('modules.hints.device.wiring')} block>
      <div className="space-y-2">
        <ChoiceGroup
          label={t('modules.outputEditor.rows')}
          value={device.order ?? 'serpentine'}
          choices={orders}
          columns={2}
          onChange={(order) => mutateDevice(index, (next) => { next.order = order })}
        />
        <ChoiceGroup
          label={t('modules.outputEditor.firstLamp')}
          value={device.origin ?? 'top_left'}
          choices={origins}
          columns={2}
          onChange={(origin) => mutateDevice(index, (next) => { next.origin = origin })}
        />
        <ChoiceGroup
          label={t('modules.outputEditor.turn')}
          value={String(device.rotation_deg ?? 0)}
          choices={turns}
          columns={4}
          onChange={(degrees) => rotateGeometry(index, Number(degrees))}
        />
      </div>
    </PropertyRow>
  )
}
