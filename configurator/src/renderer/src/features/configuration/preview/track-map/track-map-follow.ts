import { type TrackMapWidgetConfiguration } from '@shared/configuration-schema'
import { TRACK_MAP_ORDER_BINDING, TRACK_MAP_ROLES, type TrackMapCar } from '@shared/track-map-codec'
import type { PreviewValues } from '../values/preview-values'
import { type MapPoint, type MapProjection, carPoint } from './track-map-geometry'
import { TRACK_MAP_DEFAULTS } from './track-map-look'

const PERCENT = 100

export function followMagnify(configuration: TrackMapWidgetConfiguration, values: PreviewValues): number {
  const zoom = (configuration.follow_zoom_percent ?? TRACK_MAP_DEFAULTS.followZoomPercent) / PERCENT
  const share = (configuration.zoom_out_percent ?? TRACK_MAP_DEFAULTS.zoomOutPercent) / PERCENT
  const from = configuration.zoom_out_from ?? TRACK_MAP_DEFAULTS.zoomOutFrom
  const to = configuration.zoom_out_to ?? TRACK_MAP_DEFAULTS.zoomOutTo
  const speed = configuration.source ? values.numberFor(configuration.source) : undefined
  if (speed === undefined || share <= 0 || to <= from) return zoom
  const reached = Math.min(Math.max((speed - from) / (to - from), 0), 1)
  return Math.max(zoom * (1 - share * reached), 1)
}

export function followProjection(
  projection: MapProjection,
  cars: readonly TrackMapCar[],
  laneDrawn: boolean,
  magnify: number,
  size: { width: number; height: number }
): MapProjection {
  const player = cars.filter((car) => car.role === TRACK_MAP_ROLES.player).at(-1)
  const focus = player ? carPoint(projection, player, laneDrawn) : { x: size.width / 2, y: size.height / 2 }
  const shown = (point: MapPoint): MapPoint => ({
    x: (point.x - focus.x) * magnify + size.width / 2,
    y: (point.y - focus.y) * magnify + size.height / 2
  })
  return { ...projection, track: projection.track.map(shown), pit: projection.pit.map(shown) }
}

export function carsByPosition(values: PreviewValues): boolean {
  return !values.started() || values.numberFor({ binding: TRACK_MAP_ORDER_BINDING }) === 1
}
