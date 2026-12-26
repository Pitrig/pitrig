import type { LampSize } from './lamp-player'

const EDGE = 0.5
const STRIP_EDGE = 0.75
const GAP = 0.13
const ROUNDING = 0.26
const SMALLEST_PITCH = 2
const MOST_KEPT = 12

export type Pen = CanvasRenderingContext2D

export interface LampSheet {
  left: number
  top: number
  pitch: number
  tall: number
  bulbs: Pen
  holes: Pen
}

export function penOf(canvas: HTMLCanvasElement): Pen {
  const pen = canvas.getContext('2d')
  if (!pen) throw new Error('No 2D canvas')
  return pen
}

export function newPen(width: number, height: number): Pen {
  return penOf(Object.assign(document.createElement('canvas'), { width, height }))
}

function edgeOf({ strip }: LampSize): number {
  return strip ? STRIP_EDGE : EDGE
}

export function shapeOf(size: LampSize): string {
  return `${size.width + EDGE * 2} / ${size.height + edgeOf(size) * 2}`
}

function newSheet(size: LampSize, pixels: number): LampSheet {
  const { width, height } = size
  const pitch = Math.max(Math.floor(pixels / (width + EDGE * 2)), SMALLEST_PITCH)
  const tall = Math.round(pitch * (height + edgeOf(size) * 2))
  const left = Math.round((pixels - pitch * width) / 2)
  const top = Math.round((tall - pitch * height) / 2)
  const holes = newPen(pixels, tall)
  const gap = Math.max(pitch * GAP, 0.5)
  const side = pitch - gap * 2
  holes.fillStyle = '#FFFFFF'
  holes.beginPath()
  for (let y = 0; y < height; ++y) {
    for (let x = 0; x < width; ++x) {
      const [across, down] = [left + x * pitch + gap, top + y * pitch + gap]
      holes.roundRect(across, down, side, side, side * ROUNDING)
    }
  }
  holes.fill()
  return { left, top, pitch, tall, bulbs: newPen(pixels, tall), holes }
}

export class LampSheets {
  private readonly made = new Map<string, LampSheet>()

  sheetFor(size: LampSize, pixels: number): LampSheet {
    const key = [size.width, size.height, size.strip, pixels].join()
    const kept = this.made.get(key)
    if (kept) return kept
    if (this.made.size >= MOST_KEPT) this.made.clear()
    const sheet = newSheet(size, pixels)
    this.made.set(key, sheet)
    return sheet
  }
}
