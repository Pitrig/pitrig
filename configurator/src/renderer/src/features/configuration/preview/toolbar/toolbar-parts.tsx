import { type ReactNode, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import { useDashboardEditorStore } from '../../dashboard-editor'

export const TOOLBAR_ITEM = 'flex h-6 items-center rounded-md hover:bg-muted'
export const TOOLBAR_ITEM_ACTIVE = 'bg-muted font-medium text-foreground'
export const TOOLBAR_GHOST = 'flex h-6 items-center rounded-md px-1.5 text-muted-foreground hover:bg-muted hover:text-foreground'

const FADE_PX = 24
const STEP_OF_WIDTH = 0.7

export function ToolbarGroup({
  label,
  children
}: {
  label: string
  children: ReactNode
}): React.JSX.Element {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex min-w-0 max-w-full flex-wrap items-center gap-x-0.5 gap-y-1 rounded-lg border bg-muted/20 p-0.5"
    >
      <span className="flex-none px-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground @max-[30rem]:hidden">
        {label}
      </span>
      {children}
    </div>
  )
}

export function ToolbarDivider(): React.JSX.Element {
  return <span aria-hidden className="mx-0.5 h-3.5 w-px flex-none bg-border" />
}

export function ScrollRow({ children }: { children: ReactNode }): React.JSX.Element {
  const area = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const [hidden, setHidden] = useState({ start: false, end: false })
  const screen = useDashboardEditorStore((state) => state.activeScreenIndex)
  const layer = useDashboardEditorStore((state) => state.activeLayerIndex)

  useEffect(() => {
    const element = area.current
    const inner = content.current
    if (!element || !inner) return
    const measure = (): void => {
      const start = element.scrollLeft > 1
      const end = element.scrollLeft + element.clientWidth < element.scrollWidth - 1
      setHidden((current) => (current.start === start && current.end === end ? current : { start, end }))
    }
    measure()
    element.addEventListener('scroll', measure, { passive: true })
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    observer.observe(inner)
    return () => {
      element.removeEventListener('scroll', measure)
      observer.disconnect()
    }
  }, [])

  useEffect(() => {
    const element = area.current
    const tab = element?.querySelector('[aria-pressed="true"]')
    if (!element || !tab) return
    const outer = element.getBoundingClientRect()
    const box = tab.getBoundingClientRect()
    if (box.left < outer.left + FADE_PX) element.scrollLeft += box.left - outer.left - FADE_PX
    else if (box.right > outer.right - FADE_PX) element.scrollLeft += box.right - outer.right + FADE_PX
  }, [screen, layer])

  const scrollBy = (direction: number): void => {
    const element = area.current
    element?.scrollBy({ left: direction * element.clientWidth * STEP_OF_WIDTH, behavior: 'smooth' })
  }

  const mask =
    hidden.start || hidden.end
      ? `linear-gradient(to right, ${
          hidden.start ? `transparent 0, #000 ${FADE_PX}px` : '#000 0'
        }, ${hidden.end ? `#000 calc(100% - ${FADE_PX}px), transparent 100%` : '#000 100%'})`
      : undefined

  return (
    <div className="@container relative min-w-0 flex-1">
      <div
        ref={area}
        className="h-8 overflow-x-auto overflow-y-hidden [scrollbar-width:none]"
        style={{ maskImage: mask }}
        onWheel={(event) => {
          event.currentTarget.scrollLeft += event.deltaY
        }}
      >
        <div ref={content} className="flex h-8 w-max items-center gap-1.5 text-xs [&>*]:flex-none">
          {children}
        </div>
      </div>
      {hidden.start ? <ScrollArrow icon={ChevronLeft} side="left-0" onClick={() => scrollBy(-1)} /> : null}
      {hidden.end ? <ScrollArrow icon={ChevronRight} side="right-0" onClick={() => scrollBy(1)} /> : null}
    </div>
  )
}

function ScrollArrow({
  icon: Icon,
  side,
  onClick
}: {
  icon: LucideIcon
  side: string
  onClick: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-hidden
      tabIndex={-1}
      className={`absolute inset-y-0 ${side} flex w-5 items-center justify-center text-muted-foreground hover:text-foreground`}
      onClick={onClick}
    >
      <Icon className="size-4" />
    </button>
  )
}
