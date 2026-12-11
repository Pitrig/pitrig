import type { RgbColor } from './configuration-schema'

const EVEN_STEPS = 192
const SAMPLES = 384
const LAMP_GAMMA = 2.2

type Lab = [number, number, number]
type Channels = [number, number, number]

function hueChannels(turn: number): Channels {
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

function perceived(turn: number): Lab {
  const light = (channel: number): number => Math.pow(channel / 255, LAMP_GAMMA)
  const [r, g, b] = hueChannels(turn)
  const red = light(r)
  const green = light(g)
  const blue = light(b)
  const l = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue)
  const m = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue)
  const s = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  ]
}

function distance(from: Lab, to: Lab): number {
  return Math.hypot(from[0] - to[0], from[1] - to[1], from[2] - to[2])
}

function evenSteps(): number[] {
  let total = 0
  let previous = perceived(0)
  for (let sample = 1; sample <= SAMPLES; sample += 1) {
    const next = perceived(sample / SAMPLES)
    total += distance(previous, next)
    previous = next
  }
  const steps = new Array<number>(EVEN_STEPS + 1).fill(0)
  steps[EVEN_STEPS] = 1
  let travelled = 0
  let step = 1
  previous = perceived(0)
  for (let sample = 1; sample <= SAMPLES && step < EVEN_STEPS; sample += 1) {
    const next = perceived(sample / SAMPLES)
    const length = distance(previous, next)
    while (step < EVEN_STEPS && travelled + length >= (total * step) / EVEN_STEPS) {
      const into = length > 0 ? ((total * step) / EVEN_STEPS - travelled) / length : 0
      steps[step] = (sample - 1) / SAMPLES + into / SAMPLES
      step += 1
    }
    travelled += length
    previous = next
  }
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
