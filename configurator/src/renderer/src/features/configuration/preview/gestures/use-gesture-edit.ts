import { useEffect, useRef } from 'react'

import { useDraftStore } from '@/features/device/draft/draft-store'

interface GestureEdit {
  startEdit: () => void
  finishEdit: () => void
}

function closeEdit(editing: { current: boolean }): void {
  if (!editing.current) return
  editing.current = false
  useDraftStore.getState().endEdit()
}

export function useGestureEdit(abort: () => boolean): GestureEdit {
  const editing = useRef(false)
  const abortRef = useRef(abort)
  useEffect(() => {
    abortRef.current = abort
  })

  const startEdit = (): void => {
    if (editing.current) return
    editing.current = true
    useDraftStore.getState().beginEdit()
  }

  const finishEdit = (): void => closeEdit(editing)

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      if (!abortRef.current()) return
      closeEdit(editing)
      event.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      closeEdit(editing)
    }
  }, [])

  return { startEdit, finishEdit }
}
