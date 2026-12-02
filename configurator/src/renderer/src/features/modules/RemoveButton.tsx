import { Trash2 } from 'lucide-react'

export function RemoveButton({
  label,
  disabled,
  onClick
}: {
  label: string
  disabled?: boolean
  onClick: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      className="flex size-7 flex-none items-center justify-center rounded-md border text-muted-foreground hover:text-foreground disabled:opacity-40"
      onClick={onClick}
    >
      <Trash2 aria-hidden className="size-3.5" />
    </button>
  )
}
