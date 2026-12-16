import { useEffect, useRef } from 'react'
import { beginStroke, endStroke } from './sprite-document'

interface Stroke {
  begin: () => void
  end: () => void
  active: () => boolean
}

export function useStroke(): Stroke {
  const painting = useRef(false)

  useEffect(() => {
    const stop = (): void => {
      if (!painting.current) return
      painting.current = false
      endStroke()
    }
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
    return () => {
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
      stop()
    }
  }, [])

  return {
    begin: () => {
      if (painting.current) endStroke()
      beginStroke()
      painting.current = true
    },
    end: () => {
      if (!painting.current) return
      painting.current = false
      endStroke()
    },
    active: () => painting.current
  }
}
