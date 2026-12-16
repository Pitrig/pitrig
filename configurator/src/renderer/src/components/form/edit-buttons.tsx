import { Plus, Trash2 } from 'lucide-react'

export function AddButton({ label, onClick }: { label: string; onClick: () => void }): React.JSX.Element {
  return (
    <button type="button" className="flex h-7 w-full items-center justify-center gap-1 rounded-md border text-foreground hover:bg-muted" onClick={onClick}>
      <Plus aria-hidden className="size-3" />
      {label}
    </button>
  )
}

export function RemoveButton({ label, disabled, onClick }: { label: string; disabled?: boolean; onClick: () => void }): React.JSX.Element {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      className="flex-none rounded-md border p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-40"
      onClick={onClick}
    >
      <Trash2 aria-hidden className="size-3" />
    </button>
  )
}
