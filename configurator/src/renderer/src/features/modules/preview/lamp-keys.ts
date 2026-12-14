export interface LampPlace {
  lamp: number
  left: number
  top: number
}

const STEPS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1]
}

function distance(from: LampPlace, to: LampPlace, step: readonly [number, number]): number {
  const along = (to.left - from.left) * step[0] + (to.top - from.top) * step[1]
  if (along <= 0) return Infinity
  const across = Math.abs((to.left - from.left) * step[1]) + Math.abs((to.top - from.top) * step[0])
  return along + across * 4
}

export function neighbourLamp(
  places: readonly LampPlace[],
  count: number,
  lamp: number,
  key: string
): number | undefined {
  const step = STEPS[key]
  if (step) {
    if (places.length === 0) return clamp(lamp + (step[0] + step[1]), count)
    const from = places.find((place) => place.lamp === lamp)
    if (!from) return undefined
    let best: LampPlace | undefined
    let bestDistance = Infinity
    for (const place of places) {
      const reach = distance(from, place, step)
      if (reach < bestDistance) {
        best = place
        bestDistance = reach
      }
    }
    return best?.lamp
  }
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return undefined
}

function clamp(lamp: number, count: number): number {
  return Math.max(0, Math.min(count - 1, lamp))
}
