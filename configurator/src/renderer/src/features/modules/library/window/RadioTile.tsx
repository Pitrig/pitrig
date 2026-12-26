import { cn } from '@/lib/utils'
import { PILL_OFF, PILL_ON } from './Pills'

export function RadioTile({
  group,
  label,
  checked,
  onChoose,
  children
}: {
  group: string
  label: string
  checked: boolean
  onChoose: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <label
      className={cn(
        'relative flex cursor-pointer flex-col gap-1 rounded-md border p-1 text-[10px]',
        'focus-within:ring-2 focus-within:ring-primary',
        checked ? PILL_ON : PILL_OFF
      )}
    >
      <input
        type="radio"
        className="absolute inset-0 size-full cursor-pointer opacity-0"
        name={group}
        checked={checked}
        onChange={onChoose}
      />
      {children}
      <span className="line-clamp-2 text-center leading-3">{label}</span>
    </label>
  )
}
