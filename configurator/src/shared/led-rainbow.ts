import type { RgbColor } from './configuration-schema'

const SECTORS = 6
const QUARTERS = 4
const PARTS = SECTORS * QUARTERS
const EVEN_STEPS = 192
const SAMPLES = 768
const LAMP_GAMMA = 2.2

type Triple = [number, number, number]
type Matrix = [Triple, Triple, Triple]

const EMITTERS: readonly { x: number; y: number; millicandela: number }[] = [
  { x: 0.6961, y: 0.3038, millicandela: 405 },
  { x: 0.1022, y: 0.8285, millicandela: 690 },
  { x: 0.1332, y: 0.0435, millicandela: 190 }
]

const KEYS: readonly Triple[] = [
  [255, 0, 0],
  [255, 255, 0],
  [0, 255, 0],
  [0, 255, 255],
  [0, 0, 255],
  [255, 0, 255]
]

const XYZ_TO_CONES: Matrix = [
  [0.8189330101, 0.3618667424, -0.1288597137],
  [0.0329845436, 0.9293118715, 0.0361456387],
  [0.0482003018, 0.2643662691, 0.633851707]
]

function lightToCones(): Matrix {
  const total = EMITTERS.reduce((sum, emitter) => sum + emitter.millicandela, 0)
  const [red = [0, 0, 0], green = [0, 0, 0], blue = [0, 0, 0]] = EMITTERS.map(
    ({ x, y, millicandela }): Triple => {
      const luminance = millicandela / total
      return [(x / y) * luminance, luminance, ((1 - x - y) / y) * luminance]
    }
  )
  const row = ([a, b, c]: Triple): Triple => [
    a * red[0] + b * red[1] + c * red[2],
    a * green[0] + b * green[1] + c * green[2],
    a * blue[0] + b * blue[1] + c * blue[2]
  ]
  return [row(XYZ_TO_CONES[0]), row(XYZ_TO_CONES[1]), row(XYZ_TO_CONES[2])]
}

const LIGHT_TO_CONES = lightToCones()

function hueChannels(turn: number): Triple {
  const hue = (turn - Math.floor(turn)) * 6
  const sector = Math.min(Math.floor(hue), 5)
  const rise = Math.trunc((hue - sector) * 255)
  const fall = 255 - rise
  switch (sector) {
    case 0: return [255, rise, 0]
    case 1: return [fall, 255, 0]
    case 2: return [0, 255, rise]
    case 3: return [0, fall, 255]
    case 4: return [rise, 0, 255]
    default: return [255, 0, fall]
  }
}

function perceived(channels: Triple): Triple {
  const lamp = channels.map((channel) => Math.pow(channel / 255, LAMP_GAMMA))
  const cone = LIGHT_TO_CONES.map((row) =>
    Math.cbrt(row[0] * (lamp[0] ?? 0) + row[1] * (lamp[1] ?? 0) + row[2] * (lamp[2] ?? 0))
  )
  const [l = 0, m = 0, s = 0] = cone
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  ]
}

function hueOf(channels: Triple): number {
  const [, a, b] = perceived(channels)
  return Math.atan2(b, a)
}

function wrapped(angle: number): number {
  return angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI))
}

function partOf(sample: number, keys: readonly number[]): number {
  const turn = (sample + 0.5) / SAMPLES
  const sector = Math.min(Math.floor(turn * SECTORS), SECTORS - 1)
  const start = keys[sector] ?? 0
  const span = wrapped((keys[(sector + 1) % SECTORS] ?? 0) - start)
  const done = wrapped(hueOf(hueChannels(turn)) - start) / span
  return sector * QUARTERS + Math.floor(Math.min(Math.max(done * QUARTERS, 0), QUARTERS - 1))
}

function walkSamples(
  keys: readonly number[],
  visit: (sample: number, length: number, part: number) => void
): void {
  let previous = perceived(hueChannels(0))
  for (let sample = 0; sample < SAMPLES; sample += 1) {
    const next = perceived(hueChannels((sample + 1) / SAMPLES))
    const length = Math.hypot(next[0] - previous[0], next[1] - previous[1], next[2] - previous[2])
    visit(sample, length, partOf(sample, keys))
    previous = next
  }
}

function evenSteps(): number[] {
  const keys = KEYS.map(hueOf)
  const parts = new Array<number>(PARTS).fill(0)
  walkSamples(keys, (_sample, length, part) => {
    parts[part] = (parts[part] ?? 0) + length
  })
  const stepShare = PARTS / EVEN_STEPS
  const steps = new Array<number>(EVEN_STEPS + 1).fill(0)
  steps[EVEN_STEPS] = 1
  let travelled = 0
  let step = 1
  walkSamples(keys, (sample, length, part) => {
    const share = length / (parts[part] ?? 1)
    while (step < EVEN_STEPS && travelled + share >= stepShare * step) {
      const into = share > 0 ? (stepShare * step - travelled) / share : 0
      steps[step] = (sample + into) / SAMPLES
      step += 1
    }
    travelled += share
  })
  return steps
}

let steps: number[] | undefined

function evened(turn: number): number {
  steps ??= evenSteps()
  const place = (turn - Math.floor(turn)) * EVEN_STEPS
  const step = Math.min(Math.floor(place), EVEN_STEPS - 1)
  const from = steps[step] ?? 0
  const to = steps[step + 1] ?? 1
  return from + (to - from) * (place - step)
}

export function wheel(turn: number): RgbColor {
  const channels = hueChannels(evened(turn))
  return `#${channels.map((v) => v.toString(16).padStart(2, '0')).join('')}` as RgbColor
}
