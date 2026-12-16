import { useEffect, useRef, useState } from 'react'
import { useFormEnvironment } from './form-environment'

const SETTLE_MS = 200

export function useLiveCommit<T>(value: T, commit: (value: T) => void): [T, (next: T) => void, () => void] {
  const environment = useRef(useFormEnvironment())
  const [local, setLocal] = useState(value)
  const [settled, setSettled] = useState(0)
  const editing = useRef(false)
  const grouped = useRef(false)
  const latest = useRef(commit)
  const frame = useRef<number | undefined>(undefined)

  useEffect(() => {
    latest.current = commit
  })

  useEffect(() => {
    if (!editing.current) setLocal(value)
  }, [value, settled])

  const cancelFrame = (): void => {
    if (frame.current === undefined) return
    cancelAnimationFrame(frame.current)
    frame.current = undefined
  }
  const endGroup = (): void => {
    if (!grouped.current) return
    grouped.current = false
    environment.current.endEdit()
  }
  const endEditing = (): void => {
    editing.current = false
    setSettled((count) => count + 1)
  }

  useEffect(() => {
    if (!editing.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = undefined
      latest.current(local)
    })
    const settle = window.setTimeout(() => {
      endEditing()
      endGroup()
    }, SETTLE_MS)
    return () => {
      cancelFrame()
      window.clearTimeout(settle)
    }
  }, [local])

  useEffect(
    () => () => {
      cancelFrame()
      endGroup()
    },
    []
  )

  const change = (next: T): void => {
    if (!grouped.current) {
      grouped.current = true
      environment.current.beginEdit()
    }
    editing.current = true
    setLocal(next)
  }
  const flush = (): void => {
    cancelFrame()
    if (editing.current) {
      endEditing()
      latest.current(local)
    }
    endGroup()
  }
  return [local, change, flush]
}
