import { useCallback, useEffect, useRef, useState } from 'react'

import { usePopoverAnchor } from './popover-anchor'

export function useFocusPopover(
  width: number,
  height?: number
): ReturnType<typeof usePopoverAnchor> & { open: boolean; setOpen: (open: boolean) => void } {
  const [open, setOpen] = useState(false)
  const returnTo = useRef<HTMLButtonElement | null>(null)
  const dismiss = useCallback(() => {
    setOpen(false)
    returnTo.current?.focus()
  }, [])
  const anchored = usePopoverAnchor(open, width, dismiss, height)
  const { trigger } = anchored
  useEffect(() => {
    returnTo.current = trigger.current
  })
  return { ...anchored, open, setOpen }
}
