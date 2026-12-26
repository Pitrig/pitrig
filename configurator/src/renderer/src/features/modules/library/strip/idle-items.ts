import type { LedEffect, RgbColor } from '@shared/configuration-schema'
import type { Scheme } from '../color-schemes'
import { whenNoGame } from '../../no-game'
import { noGame } from '../demo-values'
import { COVER, layers, line, looped, motion, run, solid } from '../layer-parts'
import { stripItem, type NamedId, type StripItem } from '../library-item'
import { noise, shaded, TURN, wave } from '../picture-parts'
import { pictureWidth, spread, wholeRow } from '../strip-moves'

const FRAMES = 16
const LONG: LedEffect = { span: 5 }

type RowLevel = (x: number, phase: number, frame: number, width: number) => number

interface Drawn {
  sprite: string
  layer: string
  speedMs: number
  colors: readonly RgbColor[]
}

function drawnItem(
  id: NamedId<'modules.library.strip'>,
  { sprite, layer, speedMs, colors }: Drawn,
  level: RowLevel
): StripItem {
  return stripItem(
    id,
    'idle',
    (_scheme, lamps) => {
      const width = pictureWidth(lamps)
      return {
        effects: [looped(sprite, speedMs, { id: layer, ...spread(lamps), ...whenNoGame() })],
        sprites: [
          shaded({ id: sprite, width, height: 1, frames: FRAMES, colors }, (x, _y, phase, frame) =>
            level(x, phase, frame, width)
          )
        ]
      }
    },
    noGame
  )
}

function idleItem(
  id: NamedId<'modules.library.strip'>,
  build: (scheme: Scheme, lamps: number) => LedEffect[]
): StripItem {
  return stripItem(id, 'idle', (scheme, lamps) => layers(...build(scheme, lamps)), noGame)
}

export const IDLE_ITEMS: readonly StripItem[] = [
  idleItem('rainbow', ({ ink }, lamps) => [
    motion('Rainbow', 'rainbow', ink, 4000, wholeRow(lamps), whenNoGame())
  ]),
  drawnItem(
    'aurora',
    {
      sprite: 'aurora',
      layer: 'Aurora',
      speedMs: 420,
      colors: ['#28F046', '#0FB428', '#062A3C', '#B41EF0', '#DC3CFF']
    },
    (x, phase) => {
      const sway =
        0.58 * Math.sin(TURN * (x / 16 + phase)) + 0.42 * Math.sin(TURN * (x / 7 - 2 * phase) + 1)
      return 0.5 + 0.5 * Math.sign(sway) * Math.sqrt(Math.abs(sway))
    }
  ),
  drawnItem(
    'pitrigWave',
    {
      sprite: 'brand',
      layer: 'Pitrig wave',
      speedMs: 300,
      colors: ['#1A0420', '#9C1EF0', '#D02EFE', '#FF5AB4']
    },
    (x, phase) => wave(x / 16 - phase) ** 1.3
  ),
  idleItem('breath', ({ best }, lamps) => [
    motion('Breathing', 'pulse', best, 4200, wholeRow(lamps), whenNoGame())
  ]),
  drawnItem(
    'scanner',
    {
      sprite: 'scan',
      layer: 'Scanner',
      speedMs: 90,
      colors: ['#0A0000', '#FF1414', '#FF7A5C']
    },
    (x, phase, _frame, width) => {
      const eye = (1 - Math.abs(2 * phase - 1)) * (width - 1)
      return Math.exp(-((x - eye) ** 2) / 3.2)
    }
  ),
  drawnItem(
    'fire',
    {
      sprite: 'fire',
      layer: 'Fire',
      speedMs: 120,
      colors: ['#1A0300', '#C81E00', '#FF7A00', '#FFD75A']
    },
    (x, _phase, frame) =>
      0.18 +
      0.4 * noise(x, frame) +
      0.34 * noise(Math.floor(x / 3), Math.floor(frame / 2) + 40)
  ),
  idleItem('stars', (_scheme, lamps) => [
    solid('Night', '#05030F', wholeRow(lamps), whenNoGame()),
    motion('Stars', 'sparkle', '#DCD2FF', 1100, { span: 3 }, wholeRow(lamps), whenNoGame())
  ]),
  idleItem('comets', (_scheme, lamps) => [
    motion('Comet 1', 'comet', '#C02EFE', 1900, LONG, COVER, wholeRow(lamps), whenNoGame()),
    motion('Comet 2', 'comet', '#00C2FF', 2300, LONG, line(run(0, lamps, true)), whenNoGame())
  ]),
  idleItem('team', (_scheme, lamps) => [
    {
      type: 'gradient',
      id: 'Team colours',
      ...wholeRow(lamps),
      stops: [
        { at: 0, color: '#00A19C' },
        { at: 0.5, color: '#C8CCCE' },
        { at: 1, color: '#1B1F5E' }
      ],
      ...whenNoGame()
    }
  ])
]
