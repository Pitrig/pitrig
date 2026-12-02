export interface Choice<T extends string> {
  value: T
  label: string
  glyph: React.ReactNode
}

export function ChoiceGroup<T extends string>({
  label,
  value,
  choices,
  columns,
  onChange
}: {
  label: string
  value: T
  choices: readonly Choice<T>[]
  columns: 2 | 4
  onChange: (value: T) => void
}): React.JSX.Element {
  return (
    <div className="space-y-1">
      <span className="block text-xs text-muted-foreground">{label}</span>
      <div
        role="group"
        aria-label={label}
        className={`grid gap-1 ${columns === 2 ? 'grid-cols-2' : 'grid-cols-4'}`}
      >
        {choices.map((choice) => (
          <button
            key={choice.value}
            type="button"
            aria-pressed={choice.value === value}
            className={`flex h-7 min-w-0 items-center justify-center gap-1.5 rounded-md border px-1.5 text-xs ${
              choice.value === value
                ? 'border-sky-500/50! bg-sky-500/10 text-foreground'
                : 'text-muted-foreground hover:bg-white/5'
            }`}
            onClick={() => onChange(choice.value)}
          >
            <span aria-hidden="true" className="flex-none">
              {choice.glyph}
            </span>
            <span className="truncate">{choice.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
