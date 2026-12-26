import type { RgbColor } from '@shared/configuration-schema'
import type { LayerParts } from '../library-types'
import { lampPlayer, type LampPlayer, type LampSize } from './lamp-player'
import { newPen, penOf, type LampSheets, type Pen } from './lamp-sheets'
import { openingMoment, type LampStory } from './lamp-story'

const BODY = '#0C0816'
const UNLIT: readonly [number, number, number] = [30, 25, 42]
const GLOW = 0.62
const SHARPEST = 2
const STILL_FROM_MS = 40
const STILL_SECONDS = 6
const STILL_EVERY_MS = 80
const AWAY_MS = 300

type Channels = readonly [number, number, number]

interface StillFrame {
  round: number
  seconds: number
  colors: readonly RgbColor[]
}

function channelsOf(color: RgbColor): Channels {
  const value = Number.parseInt(color.slice(1, 7), 16)
  return [value >> 16, (value >> 8) & 255, value & 255]
}

function lightOf(colors: readonly RgbColor[]): number {
  return colors.reduce((sum, color) => sum + Math.max(...channelsOf(color)), 0)
}

export class LampScreen {
  private readonly pen: Pen
  private readonly bulbs: Pen
  private readonly glow: Pen
  private readonly bulbImage: ImageData
  private readonly glowImage: ImageData
  private player: LampPlayer
  private shown: readonly RgbColor[] = []
  private kept: StillFrame | undefined
  private pixels = 0
  private playedMs = Number.NEGATIVE_INFINITY

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly parts: LayerParts,
    private readonly size: LampSize,
    private readonly story: LampStory,
    private readonly sheets: LampSheets
  ) {
    const [width, height] = [size.width + 2, size.height + 2]
    this.pen = penOf(canvas)
    this.bulbs = newPen(width, height)
    this.glow = newPen(width, height)
    this.bulbImage = this.bulbs.createImageData(width, height)
    this.glowImage = this.glow.createImageData(width, height)
    for (let at = 3; at < this.bulbImage.data.length; at += 4) {
      this.bulbImage.data[at] = 255
      this.glowImage.data[at] = 255
    }
    this.player = lampPlayer(parts, size)
  }

  play(clockMs: number): void {
    const seconds = clockMs / 1000
    if (this.story.beginsAt && clockMs - this.playedMs > AWAY_MS) {
      const begins = this.story.beginsAt(seconds)
      const { values, idle } = openingMoment(this.story, begins)
      this.player = lampPlayer(this.parts, this.size)
      this.player.frame(begins * 1000, values, idle)
    }
    this.playedMs = clockMs
    const { values, idle } = this.story.at(seconds)
    this.draw(this.player.frame(clockMs, values, idle))
  }

  still(round: number): number {
    if (this.kept?.round !== round) this.kept = this.brightest(round)
    this.draw(this.kept.colors)
    return this.kept.seconds
  }

  private brightest(round: number): StillFrame {
    const sample = lampPlayer(this.parts, this.size)
    let best: StillFrame = { round, seconds: 0, colors: [] }
    let most = -1
    const until = (this.story.heldSeconds ?? STILL_SECONDS) * 1000
    for (let ms = STILL_FROM_MS; ms <= until; ms += STILL_EVERY_MS) {
      const seconds = ms / 1000
      const { values, idle } = this.story.at(seconds)
      const colors = sample.frame(ms, values, idle)
      const light = lightOf(colors)
      if (light > most) {
        most = light
        best = { round, seconds, colors }
      }
    }
    return best
  }

  private isShown(colors: readonly RgbColor[]): boolean {
    const { shown } = this
    return shown.length === colors.length && colors.every((color, lamp) => color === shown[lamp])
  }

  private draw(colors: readonly RgbColor[]): void {
    const sharpness = Math.min(window.devicePixelRatio || 1, SHARPEST)
    const pixels = Math.round(this.canvas.clientWidth * sharpness)
    if (pixels === 0 || (pixels === this.pixels && this.isShown(colors))) return
    const { pen, size } = this
    const { left, top, pitch, tall, bulbs, holes } = this.sheets.sheetFor(size, pixels)
    if (pixels !== this.pixels) {
      this.canvas.width = pixels
      this.canvas.height = tall
    }
    this.pixels = pixels
    this.shown = colors
    colors.forEach((color, lamp) => {
      const row = Math.floor(lamp / size.width) + 1
      const at = (row * (size.width + 2) + (lamp % size.width) + 1) * 4
      channelsOf(color).forEach((level, channel) => {
        this.glowImage.data[at + channel] = level
        this.bulbImage.data[at + channel] = Math.max(level, UNLIT[channel] ?? 0)
      })
    })
    this.bulbs.putImageData(this.bulbImage, 0, 0)
    this.glow.putImageData(this.glowImage, 0, 0)
    pen.globalCompositeOperation = 'source-over'
    pen.globalAlpha = 1
    pen.fillStyle = BODY
    pen.fillRect(0, 0, pixels, tall)
    pen.globalCompositeOperation = 'lighter'
    pen.globalAlpha = GLOW
    pen.imageSmoothingEnabled = true
    const [wide, high] = [size.width * pitch, size.height * pitch]
    const { canvas: glow } = this.glow
    pen.drawImage(glow, left - pitch, top - pitch, wide + 2 * pitch, high + 2 * pitch)
    bulbs.globalCompositeOperation = 'copy'
    bulbs.imageSmoothingEnabled = false
    bulbs.drawImage(this.bulbs.canvas, 1, 1, size.width, size.height, left, top, wide, high)
    bulbs.globalCompositeOperation = 'destination-in'
    bulbs.drawImage(holes.canvas, 0, 0)
    pen.globalCompositeOperation = 'source-over'
    pen.globalAlpha = 1
    pen.drawImage(bulbs.canvas, 0, 0)
  }
}
