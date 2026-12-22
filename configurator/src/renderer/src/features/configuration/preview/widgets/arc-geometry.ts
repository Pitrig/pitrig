import { WIDGET_DEFAULTS } from '@shared/configuration-schema'
import type { RingCentering } from '@shared/configuration-schema'
import { fittedRingRadius } from '@shared/indicator-lamps'

interface Ring {
  radius: number
  centerX: number
  centerY: number
}

export function ringGeometry(
  plot: { x: number; y: number; width: number; height: number },
  thickness: number,
  configuration: {
    radius_px?: number
    x_offset_px?: number
    y_offset_px?: number
    center_angle_deg?: number
    sector_deg?: number
    centering?: RingCentering
  }
): Ring {
  const authored = configuration.radius_px ?? 0
  const radius = authored !== 0 ? Math.max(0, authored) : fittedRingRadius(plot, thickness)
  const sector = Math.min(configuration.sector_deg ?? WIDGET_DEFAULTS.arc.sector_deg, 360)
  const offset =
    configuration.centering === 'figure'
      ? figureOffset(sectorStart(configuration.center_angle_deg ?? WIDGET_DEFAULTS.arc.center_angle_deg, sector), sector, radius, thickness)
      : { x: 0, y: 0 }
  return {
    radius,
    centerX: plot.x + plot.width / 2 + (configuration.x_offset_px ?? 0) - offset.x,
    centerY: plot.y + plot.height / 2 + (configuration.y_offset_px ?? 0) - offset.y
  }
}

export function sectorStart(centerDegrees: number, sectorDegrees: number): number {
  const start = centerDegrees - sectorDegrees / 2
  return start < 0 ? start + 360 : start
}

function polar(radius: number, degrees: number): { x: number; y: number } {
  const radians = (degrees * Math.PI) / 180
  return { x: radius * Math.cos(radians), y: radius * Math.sin(radians) }
}

function insideSector(startDegrees: number, sectorDegrees: number, degrees: number): boolean {
  const travelled = (((degrees - startDegrees) % 360) + 360) % 360
  return travelled <= sectorDegrees
}

function figureOffset(
  startDegrees: number,
  sectorDegrees: number,
  radius: number,
  thickness: number
): { x: number; y: number } {
  const outer = radius + thickness / 2
  const inner = Math.max(radius - thickness / 2, 0)
  const points = [startDegrees, startDegrees + sectorDegrees].flatMap((degrees) => [
    polar(outer, degrees),
    polar(inner, degrees)
  ])
  for (let quarter = 0; quarter < 4; quarter += 1) {
    const degrees = 90 * quarter
    if (insideSector(startDegrees, sectorDegrees, degrees)) points.push(polar(outer, degrees))
  }
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  return {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2
  }
}

export function arcPath(
  centerX: number,
  centerY: number,
  radius: number,
  startDegrees: number,
  sweepDegrees: number
): string {
  const point = (degrees: number): [number, number] => {
    const radians = (degrees * Math.PI) / 180
    return [centerX + radius * Math.cos(radians), centerY + radius * Math.sin(radians)]
  }
  if (sweepDegrees >= 360) {
    const [x, y] = point(startDegrees)
    const [oppositeX, oppositeY] = point(startDegrees + 180)
    return `M ${x} ${y} A ${radius} ${radius} 0 1 1 ${oppositeX} ${oppositeY} A ${radius} ${radius} 0 1 1 ${x} ${y}`
  }
  const [startX, startY] = point(startDegrees)
  const [endX, endY] = point(startDegrees + sweepDegrees)
  return `M ${startX} ${startY} A ${radius} ${radius} 0 ${sweepDegrees > 180 ? 1 : 0} 1 ${endX} ${endY}`
}

export function needlePoints(
  centerX: number,
  centerY: number,
  radius: number,
  degrees: number
): { x1: number; y1: number; x2: number; y2: number } {
  const radians = (degrees * Math.PI) / 180
  return {
    x1: centerX,
    y1: centerY,
    x2: centerX + radius * Math.cos(radians),
    y2: centerY + radius * Math.sin(radians)
  }
}
