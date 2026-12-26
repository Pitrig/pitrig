import type {
  HardwareDeviceConfiguration,
  LedSpriteConfiguration
} from '@shared/configuration-schema'
import { frameOf, frameTimeOf, inkAt, paletteOf, spriteGeometry } from '@shared/led-sprite'
import { drawnOf } from '../modules-document'
import { chequerSprite, diagonalSprite, discSprite } from '../sprites/matrix-art'
import { SCHEMES, type Scheme } from './color-schemes'
import { looksOf, SET_FLAGS } from './flag-looks'
import { panelFlagLook } from './flag-panel-looks'
import { stripFlagLook } from './flag-strip-looks'
import { BLACK } from './layer-parts'
import { BASIC_PANEL, type LayerParts, type PanelBuild, type PanelSize } from './library-types'
import { PANEL_ITEMS, SMALL_PANEL_ITEMS } from './panel/panel-items'
import { sectorFlag } from './panel/sector-items'
import { isPanel } from './place/lamp-target'
import { isDoubled, isSmall, placedOnPanel, WHOLE_PANEL } from './place/panel-place'
import { isBarPicture } from './rev-bar/bar-art'
import { drawnIcons } from './set-icons'
import { STRIP_ITEMS } from './strip/strip-items'

type Pictures = readonly LedSpriteConfiguration[]
type Art = (scheme: Scheme, size: PanelSize) => Pictures

interface Shelf {
  usual: PanelSize
  art: readonly Art[]
  named?: ReadonlyMap<string, readonly Art[]>
  drawn: Map<string, ReadonlySet<string>>
}

const REV_BAR = 'revs'
const ICONS = 'icons'
const SIDE_LAMPS = 3
const NUMBERS = /([ -]\d+(\/\d)?|_\d+x\d+)+$/

function picturesOf({ sprites = [] }: LayerParts): Pictures {
  return sprites
}

function onEveryPlace(build: PanelBuild): Art {
  return (scheme, panel) => {
    const basic = build(scheme, BASIC_PANEL)
    const large = isDoubled(panel)
      ? placedOnPanel(basic, panel, { ...WHOLE_PANEL, scale: 2 })
      : basic
    return [basic, large, build(scheme, panel)].flatMap(picturesOf)
  }
}

function olderFlags(scheme: Scheme, panel: PanelSize): Pictures {
  const { width, height } = panel
  const banners = picturesOf(sectorFlag(scheme, panel))
  return [
    diagonalSprite('warning', width, height, '#FFFFFF'),
    discSprite('meatball', width, height, '#FF6D00'),
    chequerSprite('chequer', width, height),
    ...banners.map((banner) => ({ ...banner, id: 'sector_banner' }))
  ]
}

const PANEL_LOOKS = SET_FLAGS.flatMap((flag) =>
  looksOf('panel', flag).flatMap((look) =>
    [true, false].map(
      (shared): PanelBuild => (_scheme, panel) => panelFlagLook(flag, look, shared, panel)
    )
  )
)
const STRIP_LOOKS = SET_FLAGS.flatMap((flag) =>
  looksOf('strip', flag).map(
    (look): Art => (_scheme, { width }) =>
      picturesOf(stripFlagLook(flag, look, width, SIDE_LAMPS))
  )
)

const PANEL: Shelf = {
  usual: BASIC_PANEL,
  art: [
    ...[...PANEL_ITEMS.map(({ build }) => build), ...PANEL_LOOKS].map(onEveryPlace),
    (scheme, panel) => [BASIC_PANEL, panel].flatMap((size) => drawnIcons(scheme, size)),
    olderFlags
  ],
  drawn: new Map()
}
const SMALL: Shelf = {
  usual: { width: 7, height: 7 },
  art: [
    ...SMALL_PANEL_ITEMS.map(
      ({ build }): Art => (scheme, panel) => picturesOf(build(scheme, panel))
    ),
    olderFlags
  ],
  drawn: new Map()
}
const STRIP: Shelf = {
  usual: { width: 16, height: 1 },
  art: [
    ...STRIP_ITEMS.map(
      ({ build }): Art => (scheme, { width }) => picturesOf(build(scheme, width))
    ),
    ...STRIP_LOOKS
  ],
  drawn: new Map()
}

function plainName(id = ''): string {
  return id.replace(NUMBERS, '')
}

function framesDrawn(sprite: LedSpriteConfiguration): string[] {
  const { width, frames } = spriteGeometry(sprite)
  const colors = paletteOf(sprite).map(({ color = BLACK }) => color.toUpperCase())
  return Array.from({ length: frames }, (_, frame) => {
    const pixels = [...frameOf(sprite, frame)].map((digit) => colors[inkAt(digit, 0)] ?? BLACK)
    return [width, frameTimeOf(sprite, frame), ...pixels].join(' ')
  })
}

function keysOf(sprite: LedSpriteConfiguration): readonly string[] {
  const frames = framesDrawn(sprite)
  return plainName(sprite.id) === ICONS ? frames : [frames.join('|')]
}

function artNamed(shelf: Shelf): ReadonlyMap<string, readonly Art[]> {
  const named = new Map<string, Art[]>()
  for (const art of shelf.art) {
    const names = art(SCHEMES.classic, shelf.usual).map(({ id }) => plainName(id))
    for (const name of new Set(names)) named.set(name, [...(named.get(name) ?? []), art])
  }
  return named
}

function drawnAs(shelf: Shelf, name: string, size: PanelSize): ReadonlySet<string> {
  const key = `${name} ${size.width}x${size.height}`
  const known = shelf.drawn.get(key)
  if (known) return known
  shelf.named ??= artNamed(shelf)
  const drawn = (shelf.named.get(name) ?? []).flatMap((art) =>
    Object.values(SCHEMES).flatMap((scheme) => art(scheme, size))
  )
  const keys = new Set(drawn.filter(({ id }) => plainName(id) === name).flatMap(keysOf))
  shelf.drawn.set(key, keys)
  return keys
}

export function isLibraryPicture(
  sprite: LedSpriteConfiguration,
  device: HardwareDeviceConfiguration
): boolean {
  const name = plainName(sprite.id)
  if (name === REV_BAR) return isBarPicture(sprite, device)
  const panel = drawnOf(device)
  const drawn = !isPanel(device)
    ? drawnAs(STRIP, name, { width: spriteGeometry(sprite).width, height: 1 })
    : drawnAs(isSmall(panel) ? SMALL : PANEL, name, panel)
  return keysOf(sprite).every((entry) => drawn.has(entry))
}
