import type { RgbColor } from '@shared/configuration-schema'

export interface Scheme {
  go: RgbColor
  warn: RgbColor
  hot: RgbColor
  stop: RgbColor
  info: RgbColor
  grip: RgbColor
  best: RgbColor
  near: RgbColor
  ink: RgbColor
  flash: RgbColor
  cold: RgbColor
}

export type SchemeId = 'classic' | 'pitrig' | 'safe' | 'night'

export const SCHEMES: Readonly<Record<SchemeId, Scheme>> = {
  classic: {
    go: '#00C854',
    warn: '#FFD601',
    hot: '#FF8F01',
    stop: '#FF1415',
    info: '#1F5CFF',
    grip: '#00C2FE',
    best: '#A15CF8',
    near: '#FF2D96',
    ink: '#FFFFFB',
    flash: '#1F5DFF',
    cold: '#1F5EFF'
  },
  pitrig: {
    go: '#5A3BE0',
    warn: '#A15CF6',
    hot: '#FF6FB5',
    stop: '#FF2D6C',
    info: '#5B7CFF',
    grip: '#7FD1FF',
    best: '#C27BFD',
    near: '#FF2D94',
    ink: '#F1E6FF',
    flash: '#FFFFFE',
    cold: '#5B7DFF'
  },
  safe: {
    go: '#0091FF',
    warn: '#FFFBE6',
    hot: '#FFC401',
    stop: '#FF7A01',
    info: '#2B4BFF',
    grip: '#8FE3FF',
    best: '#C27BFE',
    near: '#FF5AC8',
    ink: '#FFFFFC',
    flash: '#FF7B00',
    cold: '#2B4CFF'
  },
  night: {
    go: '#0B5A2A',
    warn: '#7A5A00',
    hot: '#7A3A00',
    stop: '#8A0A00',
    info: '#16286B',
    grip: '#0C4A5E',
    best: '#4B2A7A',
    near: '#7A1546',
    ink: '#8A6A4A',
    flash: '#8A0B00',
    cold: '#16296B'
  }
}

export const SCHEME_IDS: readonly SchemeId[] = ['classic', 'pitrig', 'safe', 'night']

export const FIXED_COLORS = {
  body: '#151515',
  shut: '#1E1E1E',
  off: '#242424',
  tyre: '#2B2B2B',
  disc: '#FF2400',
  ember: '#1A0200',
  glow: '#FF8A00',
  heat: '#FFE9B0',
  gold: '#FFC400',
  silver: '#C9D3DC',
  bronze: '#D2691E',
  cup: '#FFB300',
  gleam: '#FFF3C4'
} as const satisfies Record<string, RgbColor>

export const FLAG_COLORS = {
  green: '#00C853',
  yellow: '#FFD600',
  blue: '#1F5BFF',
  white: '#F5F5F5',
  red: '#FF1414',
  orange: '#FF6D00',
  amber: '#FF8F00'
} as const satisfies Record<string, RgbColor>
