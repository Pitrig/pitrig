import { useEffect, type KeyboardEvent, type RefObject } from 'react'

function itemsOf(menu: HTMLElement | null): HTMLElement[] {
  return [...(menu?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? [])]
}

export function useMenuKeys(
  open: boolean,
  menu: RefObject<HTMLElement | null>
): (event: KeyboardEvent) => void {
  useEffect(() => {
    if (open) itemsOf(menu.current)[0]?.focus()
  }, [open, menu])

  return (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const items = itemsOf(menu.current)
    const at = items.indexOf(document.activeElement as HTMLElement)
    const step = event.key === 'ArrowDown' ? 1 : -1
    items[(at + step + items.length) % items.length]?.focus()
  }
}
