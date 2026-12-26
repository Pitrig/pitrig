export const FULL_LEVEL = 255

export interface FadeState {
  lit: boolean
  sinceMs: number
  base: number
}

export function newFadeState(): FadeState {
  return { lit: false, sinceMs: 0, base: 0 }
}

export function levelOf(fade: FadeState, fadeMs: number | undefined, nowMs: number): number {
  if (!fadeMs) return fade.lit ? FULL_LEVEL : 0
  const moved = Math.floor(((nowMs - fade.sinceMs) * FULL_LEVEL) / fadeMs)
  return fade.lit ? Math.min(fade.base + moved, FULL_LEVEL) : Math.max(fade.base - moved, 0)
}

export function turnFade(
  fade: FadeState,
  lit: boolean,
  fadeMs: number | undefined,
  nowMs: number
): void {
  if (fade.lit === lit) return
  fade.base = levelOf(fade, fadeMs, nowMs)
  fade.sinceMs = nowMs
  fade.lit = lit
}
