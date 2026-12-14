import {
  MAXIMUM_INDICATOR_SEGMENTS,
  type IndicatorSegment,
  type LedFont,
  type RgbColor
} from '@shared/configuration-schema'
import { blendColor } from '@shared/color-ramp'
import { FLAGS_PROFILE } from './flags'
import {
  area,
  COVER_BELOW,
  whenAtOrAbove,
  whenTrue,
  type LedProfile,
  type MatrixSize
} from './profile-types'
import { t } from '@shared/ui-text'

export type { LampSet, LedProfile, MatrixSize, ProfileParts } from './profile-types'

const SHIFT_RAMP: readonly RgbColor[] = ['#00C853', '#FFD600', '#FF2D95']
const SHIFT_PROGRESS = 'engine.shift_progress'
const SHIFT_PERCENT = 'engine.shift_percent'
const SHIFT_POINT = 100
const GEAR_CAUTION = 60
const GEAR_LIMIT = 100
const LOW_FUEL_BINDING = 'vehicle.fuel.laps_remaining'
const LOW_FUEL_LAPS = 2

function rampAt(position: number): RgbColor {
  const span = SHIFT_RAMP.length - 1
  const scaled = Math.min(Math.max(position, 0), 1) * span
  const index = Math.min(Math.floor(scaled), span - 1)
  const start = SHIFT_RAMP[index] as RgbColor
  return blendColor(start, SHIFT_RAMP[index + 1], scaled - index) ?? start
}

function gearFace(matrix: MatrixSize | undefined): LedFont {
  if (matrix !== undefined && matrix.height >= 8 && matrix.width >= 6) return 'bold_6x8'
  return 'bold_4x6'
}

function shiftSteps(lamps: number): IndicatorSegment[] {
  const count = Math.min(Math.max(lamps, 1), MAXIMUM_INDICATOR_SEGMENTS)
  return Array.from({ length: count }, (_, index) => {
    const position = count === 1 ? 0 : index / (count - 1)
    return {
      threshold: Number(((index + 1) / count).toFixed(4)),
      color: rampAt(position)
    }
  })
}

export const LED_PROFILES: readonly LedProfile[] = [
  {
    id: 'shift_lights',
    label: t('modules.profiles.shiftLights'),
    description:
      t('modules.profiles.oneStepPerLampFrom'),
    build: (zone, lamps) => ({
      effects: [
        {
          type: 'steps',
          id: 'Shift lights',
          ...area(zone),
          source: { binding: SHIFT_PROGRESS },
          minimum: 0,
          maximum: 100,
          steps: shiftSteps(lamps)
        },
        {
          type: 'solid',
          id: 'Limiter',
          color: '#D50000',
          blink_ms: 150,
          ...COVER_BELOW,
          ...area(zone),
          ...whenAtOrAbove(SHIFT_PERCENT, SHIFT_POINT)
        }
      ]
    })
  },
  FLAGS_PROFILE,
  {
    id: 'gear',
    label: t('modules.profiles.gear'),
    panelOnly: true,
    description:
      t('modules.profiles.theSelectedGearDrawnIn'),
    build: (zone, _lamps, matrix) => ({
      effects: [
        {
          type: 'text',
          id: 'Gear',
          font: gearFace(matrix),
          color: '#FFFFFF',
          source: { binding: 'transmission.gear_number' },
          condition_source: { binding: SHIFT_PROGRESS },
          color_rules: [
            { op: 'at_or_above', value: GEAR_LIMIT, color: '#D50000' },
            { op: 'at_or_above', value: GEAR_CAUTION, color: '#FFD600' }
          ],
          ...area(zone)
        }
      ]
    })
  },
  {
    id: 'abs_active',
    label: t('modules.profiles.aBS'),
    description: t('modules.profiles.redFlashWhileAbsIs'),
    build: (zone) => ({
      effects: [
        {
          type: 'solid',
          id: 'ABS',
          color: '#D50000',
          blink_ms: 150,
          hold_ms: 150,
          ...COVER_BELOW,
          ...area(zone),
          ...whenTrue('vehicle.aids.abs_active')
        }
      ]
    })
  },
  {
    id: 'tc_active',
    label: t('modules.profiles.tractionControl'),
    description: t('modules.profiles.orangeFlashWhileTractionControl'),
    build: (zone) => ({
      effects: [
        {
          type: 'solid',
          id: 'Traction',
          color: '#FF6D00',
          blink_ms: 150,
          hold_ms: 150,
          ...COVER_BELOW,
          ...area(zone),
          ...whenTrue('vehicle.aids.traction_control_active')
        }
      ]
    })
  },
  {
    id: 'pit_limiter',
    label: t('modules.profiles.pitLimiter'),
    description: t('modules.profiles.steadyBlueWhileTheLimiter'),
    build: (zone) => ({
      effects: [
        {
          type: 'solid',
          id: 'Pit limiter',
          color: '#2979FF',
          ...area(zone),
          ...whenTrue('vehicle.pit_limiter')
        }
      ]
    })
  },
  {
    id: 'drs',
    label: t('modules.profiles.dRS'),
    description: t('modules.profiles.dimGreenWhenAvailableBright'),
    build: (zone) => ({
      effects: [
        {
          type: 'solid',
          id: 'DRS available',
          color: '#1B5E20',
          ...area(zone),
          ...whenTrue('vehicle.drs.available')
        },
        {
          type: 'solid',
          id: 'DRS active',
          color: '#00E676',
          ...area(zone),
          ...whenTrue('vehicle.drs.active')
        }
      ]
    })
  },
  {
    id: 'idle',
    label: t('modules.profiles.linkLost'),
    description: t('modules.profiles.aSlowRainbowOnceTelemetry'),
    build: (zone) => ({
      effects: [
        {
          type: 'animation',
          id: 'Link lost',
          animation: 'rainbow',
          speed_ms: 4000,
          gate: 'telemetry_idle',
          ...area(zone)
        }
      ]
    })
  },
  {
    id: 'low_fuel',
    label: t('modules.profiles.lowFuel'),
    description: t('modules.profiles.lowFuelDescription'),
    build: (zone) => ({
      effects: [
        {
          type: 'solid',
          id: 'Low fuel',
          color: '#FFB300',
          ...COVER_BELOW,
          ...area(zone),
          gate: 'conditions',
          condition_source: { binding: LOW_FUEL_BINDING },
          conditions: [{ op: 'below', value: LOW_FUEL_LAPS }]
        }
      ]
    })
  },
  {
    id: 'pit_now',
    label: t('modules.profiles.pitNow'),
    description: t('modules.profiles.pitNowDescription'),
    build: (zone) => ({
      effects: [
        {
          type: 'solid',
          id: 'Pit now',
          color: '#FF1744',
          blink_ms: 400,
          ...COVER_BELOW,
          ...area(zone),
          ...whenTrue('vehicle.fuel.pit_now')
        }
      ]
    })
  }
]
