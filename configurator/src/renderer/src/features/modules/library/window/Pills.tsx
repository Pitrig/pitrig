import { cn } from '@/lib/utils'

export interface Pill<Value extends string> {
  value: Value
  label: string
  title?: string
}

export const PILL =
  'rounded-md border px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'
export const PILL_ON = 'border-sky-500/50! bg-sky-500/10 text-foreground'
export const PILL_OFF = 'text-muted-foreground hover:bg-white/5'

export function Pills<Value extends string>({
  label,
  value,
  pills,
  onChange
}: {
  label: string
  value: Value | undefined
  pills: readonly Pill<Value>[]
  onChange: (value: Value) => void
}): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-1">
      <span aria-hidden="true" className="pr-1 text-muted-foreground">
        {label}
      </span>
      <div role="group" aria-label={label} className="contents">
        {pills.map((pill) => (
          <button
            key={pill.value}
            type="button"
            aria-pressed={pill.value === value}
            title={pill.title}
            className={cn(PILL, pill.value === value ? PILL_ON : PILL_OFF)}
            onClick={() => onChange(pill.value)}
          >
            {pill.label}
          </button>
        ))}
      </div>
    </div>
  )
}
