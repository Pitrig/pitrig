import type { LedEffect } from '@shared/configuration-schema'
import { maxFramesFor } from '@shared/led-sprite'
import type { LayerParts, PanelSize } from './library-types'
import { picture, type Inks, type Rows } from './picture-parts'

interface Sheets<Drawing extends string> {
  name: string
  size: PanelSize
  inks: Inks
  drawingOf: (effect: LedEffect) => Drawing | undefined
  draw: (drawing: Drawing) => Rows
}

export function onSheets<Drawing extends string>(
  effects: readonly LedEffect[],
  { name, size, inks, drawingOf, draw }: Sheets<Drawing>
): Required<LayerParts> {
  const perSheet = maxFramesFor(size.width, size.height)
  const used = [...new Set(effects.flatMap((effect) => drawingOf(effect) ?? []))]
  const sheetName = (sheet: number): string => (sheet > 0 ? `${name}-${sheet + 1}` : name)
  return {
    effects: effects.map((effect) => {
      const drawing = drawingOf(effect)
      if (!drawing) return effect
      const at = used.indexOf(drawing)
      const frame = at % perSheet
      return {
        ...effect,
        sprite: sheetName(Math.floor(at / perSheet)),
        ...(frame > 0 ? { sprite_frame: frame } : {})
      }
    }),
    sprites: Array.from({ length: Math.ceil(used.length / perSheet) }, (_, sheet) => {
      const drawings = used.slice(sheet * perSheet, (sheet + 1) * perSheet)
      return picture(sheetName(sheet), drawings.map(draw), inks)
    })
  }
}
