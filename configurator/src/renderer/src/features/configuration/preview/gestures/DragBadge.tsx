import { t } from '@shared/ui-text'
import type { Feedback } from './canvas-gesture-context'
import { accelerator } from '../platform-keys'

const WIDTH_PX = 270
const HEIGHT_PX = 58
const GAP_PX = 18

export function DragBadge({ feedback }: { feedback: Feedback }): React.JSX.Element | null {
  const { badge, pointer } = feedback
  if (!badge || !pointer) return null
  const { placement, mode } = badge
  const title =
    mode === 'move' ? `${placement.x}, ${placement.y}` : `${placement.width} × ${placement.height}`
  const keys = t(mode === 'move' ? 'canvas.gesture.keysMove' : 'canvas.gesture.keysResize', {
    key: accelerator()
  })
  const flipX = pointer.x + GAP_PX + WIDTH_PX > window.innerWidth
  const flipY = pointer.y + GAP_PX + HEIGHT_PX > window.innerHeight
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed z-40 rounded-md border border-sky-500/60 bg-slate-900/90 px-2 py-1 text-sky-100 shadow-lg"
      style={{
        left: pointer.x,
        top: pointer.y,
        width: WIDTH_PX,
        transform: `translate(${flipX ? `calc(-100% - ${GAP_PX}px)` : `${GAP_PX}px`}, ${
          flipY ? `calc(-100% - ${GAP_PX}px)` : `${GAP_PX}px`
        })`
      }}
    >
      <div className="font-mono text-[11px] leading-4">{title}</div>
      <div className="text-[10px] leading-3 text-sky-200/70">{keys}</div>
    </div>
  )
}
