import { useCallback, useState } from 'react'

import { logicalPoint } from './canvas-geometry'
import type { CanvasContext } from './gestures/canvas-gesture-context'

interface CanvasMenu {
  x: number
  y: number
  widgetId?: string
  at?: { x: number; y: number }
}

export type OpenCanvasMenu = (event: React.MouseEvent, widgetId?: string) => void

export function useCanvasMenu({ svgRef, select, selectedIds }: CanvasContext): {
  menu: CanvasMenu | undefined
  openMenu: OpenCanvasMenu
  closeMenu: () => void
} {
  const [menu, setMenu] = useState<CanvasMenu>()
  const openMenu = useCallback<OpenCanvasMenu>(
    (event, widgetId) => {
      event.preventDefault()
      event.stopPropagation()
      if (widgetId && !selectedIds.includes(widgetId)) select({ type: 'widget', id: widgetId })
      setMenu({
        x: event.clientX,
        y: event.clientY,
        widgetId,
        at: logicalPoint(svgRef.current, event.clientX, event.clientY)
      })
    },
    [select, selectedIds, svgRef]
  )
  const closeMenu = useCallback(() => setMenu(undefined), [])
  return { menu, openMenu, closeMenu }
}
