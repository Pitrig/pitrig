import type { LedEffect } from '@shared/configuration-schema'
import { readMask, writeMask } from '@shared/led-render'
import { maxFramesFor } from '@shared/led-sprite'
import { without } from '../layer-parts'
import { joinedApart } from '../merge-pictures'
import { BASIC_PANEL, type LayerParts, type PanelSize } from '../library-types'
import { doubledPicture, type Box } from './doubled-picture'

export type PlaceId =
  | 'whole'
  | 'centre'
  | 'left'
  | 'right'
  | 'top'
  | 'bottom'
  | 'topLeft'
  | 'topRight'
  | 'bottomLeft'
  | 'bottomRight'

export interface PanelPlace {
  id: PlaceId
  x: number
  y: number
  scale: 1 | 2
}

const TILE = BASIC_PANEL.width
const DOUBLE = TILE * 2

export const WHOLE_PANEL: PanelPlace = { id: 'whole', x: 0, y: 0, scale: 1 }

export function isBasic({ width, height }: PanelSize): boolean {
  return width === TILE && height === TILE
}

export function isDoubled({ width, height }: PanelSize): boolean {
  return width >= DOUBLE && height >= DOUBLE
}

function tilesOn({ width, height }: PanelSize): PanelPlace[] {
  const [middle, centre] = [Math.floor((width - TILE) / 2), Math.floor((height - TILE) / 2)]
  const [right, bottom] = [width - TILE, height - TILE]
  const wide = width >= DOUBLE
  const tall = height >= DOUBLE
  const tile = (id: PlaceId, x: number, y: number): PanelPlace => ({ id, x, y, scale: 1 })
  if (wide && tall) {
    return [
      tile('topLeft', 0, 0),
      tile('topRight', right, 0),
      tile('bottomLeft', 0, bottom),
      tile('bottomRight', right, bottom)
    ]
  }
  const inMiddle = tile('centre', middle, centre)
  if (wide) return [tile('left', 0, centre), inMiddle, tile('right', right, centre)]
  if (tall) return [tile('top', middle, 0), inMiddle, tile('bottom', middle, bottom)]
  return [inMiddle]
}

export function hasOnePlace(panel: PanelSize): boolean {
  return tilesOn(panel).length === 1
}

export function isSmall({ width, height }: PanelSize): boolean {
  return width < TILE || height < TILE
}

export function isField({ effects }: LayerParts): boolean {
  return effects.every(
    ({ type, panel_mask: mask }) => mask === undefined && type !== 'sprite' && type !== 'text'
  )
}

export function placesOn(panel: PanelSize, anySize: boolean): readonly PanelPlace[] {
  if (isBasic(panel)) return [WHOLE_PANEL]
  if (isSmall(panel)) return anySize ? [WHOLE_PANEL] : []
  const whole: PanelPlace[] = anySize
    ? [WHOLE_PANEL]
    : isDoubled(panel)
      ? [{ ...WHOLE_PANEL, scale: 2 }]
      : []
  return [...whole, ...tilesOn(panel)]
}

function chosenIn(effect: LedEffect): boolean[] {
  return readMask(effect.panel_mask ?? '', TILE * TILE)
}

function boxAround(chosen: readonly boolean[]): Box {
  const lamps = chosen.flatMap((lit, at) => (lit ? [at] : []))
  const columns = lamps.map((at) => at % TILE)
  const rows = lamps.map((at) => Math.floor(at / TILE))
  const [x, y] = [Math.min(...columns), Math.min(...rows)]
  return { x, y, width: Math.max(...columns) - x + 1, height: Math.max(...rows) - y + 1 }
}

function within({ x, y, width, height }: Box, lamp: number): boolean {
  const column = lamp % TILE
  const row = Math.floor(lamp / TILE)
  return column >= x && row >= y && column < x + width && row < y + height
}

function areaIn(
  chosen: readonly boolean[],
  { width, height }: PanelSize,
  { x: left, y: top, scale }: PanelPlace
): LedEffect {
  const lit = Array.from({ length: width * height }, (_, lamp) => {
    const x = Math.floor(((lamp % width) - left) / scale)
    const y = Math.floor((Math.floor(lamp / width) - top) / scale)
    const inside = x >= 0 && y >= 0 && x < TILE && y < TILE
    return inside && (chosen[y * TILE + x] ?? false)
  })
  return lit.every(Boolean) ? {} : { panel_mask: writeMask(lit) }
}

function standsInMiddle({ type, panel_mask: mask }: LedEffect): boolean {
  return mask === undefined && (type === 'sprite' || type === 'text')
}

function withArea(effect: LedEffect, area: LedEffect): LedEffect {
  return { ...without(effect, 'panel_mask'), ...area }
}

function piecesFor(frames: number): Box[] {
  const half = TILE / 2
  if (frames <= maxFramesFor(DOUBLE, DOUBLE)) return [{ x: 0, y: 0, width: TILE, height: TILE }]
  if (frames <= maxFramesFor(DOUBLE, TILE)) {
    return [0, half].map((y) => ({ x: 0, y, width: TILE, height: half }))
  }
  return [0, half].flatMap((y) => [0, half].map((x) => ({ x, y, width: half, height: half })))
}

function doubledLayer(effect: LedEffect, { sprites }: LayerParts, panel: PanelSize): LayerParts {
  const place: PanelPlace = { ...WHOLE_PANEL, scale: 2 }
  const chosen = chosenIn(effect)
  const sprite = sprites?.find((entry) => entry.id === effect.sprite)
  if (effect.type !== 'sprite' || !sprite) {
    return { effects: [withArea(effect, areaIn(chosen, panel, place))] }
  }
  const pieces = piecesFor(sprite.frame_count ?? 1)
  return joinedApart(
    ...pieces.flatMap((piece, index): LayerParts[] => {
      const lit = chosen.map((held, lamp) => held && within(piece, lamp))
      if (!lit.some(Boolean)) return []
      const mark = pieces.length > 1 ? ` ${index + 1}/${pieces.length}` : ''
      const picture = doubledPicture(sprite, boxAround(chosen), boxAround(lit), mark)
      const layer = withArea(effect, areaIn(lit, panel, place))
      return [{ effects: [{ ...layer, sprite: picture.id ?? '' }], sprites: [picture] }]
    })
  )
}

export function placedOnPanel(
  parts: LayerParts,
  panel: PanelSize,
  place: PanelPlace
): LayerParts {
  if (isBasic(panel)) return parts
  if (place.scale === 2) {
    return joinedApart(...parts.effects.map((effect) => doubledLayer(effect, parts, panel)))
  }
  const alone = hasOnePlace(panel)
  return {
    effects: parts.effects.map((effect) =>
      alone && standsInMiddle(effect)
        ? effect
        : withArea(effect, areaIn(chosenIn(effect), panel, place))
    ),
    sprites: parts.sprites ?? []
  }
}
