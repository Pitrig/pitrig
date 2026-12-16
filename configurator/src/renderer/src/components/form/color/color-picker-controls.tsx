import { cssColor } from '@shared/color-alpha'
import { clamp, toHex, type Channels, type Hsv } from './color-math'
import { t } from '@shared/ui-text'

const SQUARE_HEIGHT_PX = 132

export function SaturationSquare({
  hue,
  hsv,
  onChange
}: {
  hue: number
  hsv: Hsv
  onChange: (saturation: number, brightness: number) => void
}): React.JSX.Element {
  return (
    <div
      role="presentation"
      className="relative w-full cursor-crosshair"
      style={{
        height: SQUARE_HEIGHT_PX,
        backgroundImage: `linear-gradient(to top, #000, rgba(0,0,0,0)), linear-gradient(to right, #fff, hsl(${hue} 100% 50%))`
      }}
      {...track((x, y) => onChange(x, 1 - y))}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
        style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }}
      />
    </div>
  )
}

export function HueSlider({ hue, onChange }: { hue: number; onChange: (hue: number) => void }): React.JSX.Element {
  return (
    <div
      role="slider"
      aria-label={t('inspector.colorPickerControls.hue')}
      aria-valuemin={0}
      aria-valuemax={359}
      aria-valuenow={Math.round(hue)}
      tabIndex={0}
      className="relative h-3 min-w-0 flex-1 cursor-pointer rounded-full"
      style={{
        backgroundImage:
          'linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)'
      }}
      {...track((x) => onChange(x * 359))}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') onChange(Math.max(0, hue - 2))
        else if (event.key === 'ArrowRight') onChange(Math.min(359, hue + 2))
      }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
        style={{ left: `${(hue / 359) * 100}%`, backgroundColor: `hsl(${hue} 100% 50%)` }}
      />
    </div>
  )
}

interface TrackHandlers {
  onPointerDown: (event: React.PointerEvent<HTMLElement>) => void
  onPointerMove: (event: React.PointerEvent<HTMLElement>) => void
  onPointerUp: (event: React.PointerEvent<HTMLElement>) => void
  onPointerCancel: (event: React.PointerEvent<HTMLElement>) => void
}

function track(report: (x: number, y: number) => void): TrackHandlers {
  const at = (element: HTMLElement, clientX: number, clientY: number): void => {
    const rect = element.getBoundingClientRect()
    report(
      clamp((clientX - rect.left) / rect.width, 0, 1),
      clamp((clientY - rect.top) / rect.height, 0, 1)
    )
  }
  const release = (event: React.PointerEvent<HTMLElement>): void => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }
  return {
    onPointerDown: (event) => {
      event.preventDefault()
      event.currentTarget.setPointerCapture(event.pointerId)
      at(event.currentTarget, event.clientX, event.clientY)
    },
    onPointerMove: (event) => {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
      at(event.currentTarget, event.clientX, event.clientY)
    },
    onPointerUp: release,
    onPointerCancel: release
  }
}

const CHECKER =
  'repeating-conic-gradient(#8885 0% 25%, transparent 0% 50%) 50% / 8px 8px'

export function Swatch({
  color,
  className
}: {
  color: string
  className: string
}): React.JSX.Element {
  return (
    <span aria-hidden className={`relative block overflow-hidden ${className}`} style={{ background: CHECKER }}>
      <span className="absolute inset-0" style={{ backgroundColor: cssColor(color) }} />
    </span>
  )
}

export function AlphaSlider({
  rgb,
  alpha,
  onChange
}: {
  rgb: Channels
  alpha: number
  onChange: (alpha: number) => void
}): React.JSX.Element {
  const solid = cssColor(toHex(rgb))
  return (
    <div
      role="slider"
      aria-label="A"
      aria-valuemin={0}
      aria-valuemax={255}
      aria-valuenow={alpha}
      tabIndex={0}
      className="relative h-3 w-full cursor-pointer rounded-full"
      style={{
        background: `linear-gradient(to right, transparent, ${solid}), ${CHECKER}`
      }}
      {...track((x) => onChange(Math.round(x * 255)))}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') onChange(Math.max(0, alpha - 5))
        else if (event.key === 'ArrowRight') onChange(Math.min(255, alpha + 5))
      }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
        style={{ left: `${(alpha / 255) * 100}%`, background: CHECKER }}
      >
        <span className="block size-full rounded-full" style={{ backgroundColor: cssColor(toHex(rgb, alpha)) }} />
      </span>
    </div>
  )
}
