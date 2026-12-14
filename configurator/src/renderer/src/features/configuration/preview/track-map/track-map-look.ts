import { cssColor } from '@shared/color-alpha'
import type { RgbColor, TrackMapWidgetConfiguration } from '@shared/configuration-schema'
import { TRACK_MAP_ROLES, type TrackMapCar } from '@shared/track-map-codec'
import { paintedColor } from '../preview-geometry-paint'

export const TRACK_MAP_DEFAULTS = {
  lineColor: '#6B7280',
  lineWidthPx: 3,
  carColor: '#E5E7EB',
  carSizePx: 8,
  playerColor: '#C27BFF',
  playerSizePx: 12,
  fitRotation: true,
  rotationDeg: 0,
  refreshMs: 25,
  followZoomPercent: 300,
  zoomOutFrom: 100,
  zoomOutTo: 300,
  zoomOutPercent: 0,
  positionSizePx: 10
} as const satisfies Record<string, RgbColor | number | boolean>

const HALF_STRENGTH = 0.5

export interface TrackMapLook {
  line: string
  lineWidth: number
  sectorMark: string | undefined
  pitLane: string | undefined
  finish: string | undefined
  car: string
  carSize: number
  player: string
  playerSize: number
  playerRing: string | undefined
  roles: Readonly<Record<number, string | undefined>>
  classes: readonly (string | undefined)[]
  pitCar: string | undefined
  rotationDeg: number
  fitRotation: boolean
}

export interface CarPaint {
  color: string
  opacity: number
}

export function trackMapLook(configuration: TrackMapWidgetConfiguration): TrackMapLook {
  return {
    line: cssColor(configuration.line_color ?? TRACK_MAP_DEFAULTS.lineColor) as string,
    lineWidth: configuration.line_width_px ?? TRACK_MAP_DEFAULTS.lineWidthPx,
    sectorMark: paintedColor(configuration.sector_mark_color),
    pitLane: paintedColor(configuration.pit_lane_color),
    finish: paintedColor(configuration.finish_line_color),
    car: cssColor(configuration.car_color ?? TRACK_MAP_DEFAULTS.carColor) as string,
    carSize: configuration.car_size_px ?? TRACK_MAP_DEFAULTS.carSizePx,
    player: cssColor(configuration.player_color ?? TRACK_MAP_DEFAULTS.playerColor) as string,
    playerSize: configuration.player_size_px ?? TRACK_MAP_DEFAULTS.playerSizePx,
    playerRing: paintedColor(configuration.player_border_color),
    roles: {
      [TRACK_MAP_ROLES.ahead]: paintedColor(configuration.ahead_color),
      [TRACK_MAP_ROLES.behind]: paintedColor(configuration.behind_color),
      [TRACK_MAP_ROLES.lapping]: paintedColor(configuration.lapping_color),
      [TRACK_MAP_ROLES.lapped]: paintedColor(configuration.lapped_color)
    },
    classes: [
      paintedColor(configuration.class_1_color),
      paintedColor(configuration.class_2_color),
      paintedColor(configuration.class_3_color),
      paintedColor(configuration.class_4_color)
    ],
    pitCar: paintedColor(configuration.pit_car_color),
    rotationDeg: configuration.rotation_deg ?? TRACK_MAP_DEFAULTS.rotationDeg,
    fitRotation: configuration.fit_rotation ?? TRACK_MAP_DEFAULTS.fitRotation
  }
}

export function trackColor(look: TrackMapLook, override: string | undefined): string {
  return override ?? look.line
}

export function carPaint(look: TrackMapLook, car: TrackMapCar): CarPaint {
  const color = look.roles[car.role] ?? look.classes[car.cls - 1] ?? look.car
  if (!car.pit) return { color, opacity: 1 }
  if (look.pitCar !== undefined) return { color: look.pitCar, opacity: 1 }
  return { color, opacity: HALF_STRENGTH }
}
