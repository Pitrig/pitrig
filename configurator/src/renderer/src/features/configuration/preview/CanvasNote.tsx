import { cn } from '@/lib/utils'

export function CanvasNote({
  text,
  over = false
}: {
  text: string
  over?: boolean
}): React.JSX.Element {
  return (
    <div
      role="status"
      className={cn(
        'pointer-events-none grid size-full place-items-center p-4',
        over && 'absolute inset-0 z-10 bg-black/65'
      )}
    >
      <span className="rounded-lg border bg-card/95 px-4 py-2.5 text-[13px] text-foreground">{text}</span>
    </div>
  )
}
