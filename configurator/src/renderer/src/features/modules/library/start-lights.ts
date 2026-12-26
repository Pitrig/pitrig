import type { LedEffect } from '@shared/configuration-schema'
import { FLAG_COLORS } from './color-schemes'
import { turned } from './demo-values'
import { layers, solid, when } from './layer-parts'
import { panelItem, stripItem, type PanelItem, type StripItem } from './library-item'
import type { Demo } from './library-types'
import { area } from './panel/panel-parts'
import { rowEnds, share, wholeRow } from './strip-moves'

const LIGHTS = 'session.start_lights'
const READY = 1
const SET = 2
const GO = 3
const { red, green } = FLAG_COLORS

const lightsAt: Demo = (seconds) => ({
  [LIGHTS]: turned([0, READY, READY, SET, SET, GO, GO, 0], 0.75, seconds)
})

function rowOfLights(id: string, top: number, step: number): LedEffect {
  const lamps = area((x, y) => x % 3 !== 2 && (y === top || y === top + 1))
  return solid(id, red, lamps, when(LIGHTS, 'at_or_above', step))
}

export const PANEL_START_LIGHTS: PanelItem = panelItem(
  'startLights',
  'flags',
  () =>
    layers(
      rowOfLights('Ready', 1, READY),
      rowOfLights('Set', 5, SET),
      solid('Go', green, when(LIGHTS, 'equal', GO))
    ),
  lightsAt
)

export const STRIP_START_LIGHTS: StripItem = stripItem(
  'startLights',
  'flags',
  (_scheme, lamps) =>
    layers(
      solid('Ready', red, rowEnds(lamps, share(lamps, 0.25)), when(LIGHTS, 'equal', READY)),
      solid('Set', red, wholeRow(lamps), when(LIGHTS, 'equal', SET)),
      solid('Go', green, wholeRow(lamps), when(LIGHTS, 'equal', GO))
    ),
  lightsAt
)
