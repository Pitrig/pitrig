import { useState } from 'react'

import { Select, type SelectOption } from '@/components/ui/select'
import { useBoardActivityReason } from '@/features/device/board-activity'
import { useSaveToBoardStore } from '@/features/device/save/save-to-board-store'
import type { ActionFeedback } from '@/features/configuration/configuration-actions'

interface BoardChoiceSectionProps {
  title: string
  description: string
  value?: string
  options: SelectOption<string>[]
  blocked: boolean
  onChoose: (value: string) => Promise<ActionFeedback | undefined>
}

export function BoardChoiceSection({
  title,
  description,
  value,
  options,
  blocked,
  onChoose
}: BoardChoiceSectionProps): React.JSX.Element {
  const saving = useSaveToBoardStore((state) => state.running)
  const busyReason = useBoardActivityReason()
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<ActionFeedback>()

  const choose = async (next: string): Promise<void> => {
    if (next === value) return
    setBusy(true)
    setFeedback(undefined)
    try {
      setFeedback(await onChoose(next))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="space-y-2 rounded-xl border bg-card px-4 py-3.5 text-xs text-card-foreground shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[13px] font-semibold">{title}</h3>
          <p className="mt-1 text-muted-foreground">{description}</p>
        </div>
        {value === undefined ? null : (
          <Select
            value={value}
            options={options}
            onChange={(next) => void choose(next)}
            disabled={blocked || busy || saving || busyReason !== undefined}
            title={busyReason}
            aria-label={title}
            className="w-56 flex-none"
          />
        )}
      </div>
      {feedback ? (
        <p className={`break-words text-[11px] ${feedback.kind === 'error' ? 'text-red-400' : 'text-muted-foreground'}`}>
          {feedback.message}
        </p>
      ) : null}
    </section>
  )
}
