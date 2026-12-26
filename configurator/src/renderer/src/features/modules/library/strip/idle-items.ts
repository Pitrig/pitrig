import type { LedEffect, RgbColor } from '@shared/configuration-schema'
import type { Scheme } from '../color-schemes'
import { held } from '../demo-values'
import { IDLE, layers, line, looped, motion, run, solid } from '../layer-parts'
import { stripItem, type NamedId, type StripItem } from '../library-item'
import { noise, shaded, TURN, wave } from '../picture-parts'
import { pictureWidth, spread, wholeRow } from '../strip-moves'

const FRAMES = 16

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
        effects: [looped(sprite, speedMs, { id: layer, ...spread(lamps), ...IDLE })],
        sprites: [
          shaded({ id: sprite, width, height: 1, frames: FRAMES, colors }, (x, _y, phase, frame) =>
            level(x, phase, frame, width)
          )
        ]
      }
    },
    held({})
  )
}

function idleItem(
  id: NamedId<'modules.library.strip'>,
  build: (scheme: Scheme, lamps: number) => LedEffect[]
): StripItem {
  return stripItem(id, 'idle', (scheme, lamps) => layers(...build(scheme, lamps)), held({}))
}

export const IDLE_ITEMS: readonly StripItem[] = [
  idleItem('rainbow', ({ ink }, lamps) => [
    motion('Link lost', 'rainbow', ink, 4000, wholeRow(lamps), IDLE)
  ]),
  drawnItem(
    'aurora',
    {
      sprite: 'aurora',
      layer: 'Aurora',
      speedMs: 420,
      colors: ['#02110C', '#00C78A', '#2E6BFF', '#8F3DFF']
    },
    (x, phase) =>
      0.5 +
      0.28 * Math.sin(TURN * (x / 16 + phase)) +
      0.24 * Math.sin(TURN * (x / 7 - 2 * phase) + 1)
  ),
  drawnItem(
    'pitrigWave',
    {
      sprite: 'brand',
      layer: 'Pitrig wave',
      speedMs: 300,
      colors: ['#0B0420', '#5A2BE0', '#A15CF7', '#FF7AD1']
    },
    (x, phase) => wave(x / 16 - phase) ** 1.3
  ),
  idleItem('breath', ({ best }, lamps) => [
    motion('Breathing', 'pulse', best, 4200, wholeRow(lamps), IDLE)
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
    solid('Night', '#05030F', wholeRow(lamps), IDLE),
    motion('Stars', 'sparkle', '#DCD2FF', 1100, { span: 3 }, wholeRow(lamps), IDLE)
  ]),
  idleItem('comets', (_scheme, lamps) => [
    motion('Comet 1', 'comet', '#A15CF7', 1900, { span: 5 }, wholeRow(lamps), IDLE),
    motion('Comet 2', 'comet', '#00C2FF', 2300, { span: 5 }, line(run(0, lamps, true)), IDLE)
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
      ...IDLE
    }
  ])
]
