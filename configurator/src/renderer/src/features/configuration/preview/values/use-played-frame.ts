import { useEffect, useState } from 'react'

export function usePlayedFrame(playing: boolean, frames: number, frameMs: number): number {
  const [frame, setFrame] = useState(0)
  const interval = Math.max(1, frameMs)
  useEffect(() => {
    if (!playing) return
    const started = performance.now()
    let handle = 0
    const step = (time: number): void => {
      setFrame(Math.floor(Math.max(0, time - started) / interval) % frames)
      handle = requestAnimationFrame(step)
    }
    handle = requestAnimationFrame(step)
    return () => cancelAnimationFrame(handle)
  }, [playing, frames, interval])
  return playing ? frame % frames : 0
}
