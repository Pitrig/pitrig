import { useEffect, useId, useState } from 'react'
import { t } from '@shared/ui-text'
import { CONTROL } from './control-style'
import { useLiveCommit } from './use-live-commit'

const MESSAGE_DELAY_MS = 400

interface Limits {
  min?: number
  max?: number
  allowZero?: boolean
}

function outside(value: number, { min, max, allowZero }: Limits): boolean {
  if (allowZero && value === 0) return false
  return (min !== undefined && value < min) || (max !== undefined && value > max)
}

function limitText({ min, max, allowZero }: Limits): string {
  if (min === undefined || max === undefined) {
    return max === undefined
      ? t('inspector.numberLimit.atLeast', { min: min ?? 0 })
      : t('inspector.numberLimit.upTo', { max })
  }
  if (allowZero && min > 0) return t('inspector.numberLimit.zeroOrBetween', { min, max })
  return min === 0 ? t('inspector.numberLimit.upTo', { max }) : t('inspector.numberLimit.between', { min, max })
}

export function NumberInput({
  id,
  value,
  min,
  max,
  step,
  title,
  allowZero,
  onChange
}: {
  id?: string
  value: number
  min?: number
  max?: number
  step?: number | 'any'
  title?: string
  allowZero?: boolean
  onChange: (value: number) => void
}): React.JSX.Element {
  const [local, change, flush] = useLiveCommit(value, onChange)
  const [typed, setTyped] = useState<string>()
  const [announcedFor, setAnnouncedFor] = useState<string>()
  const messageId = useId()
  const limits: Limits = { min, max, allowZero }
  const roundedOf = (raw: string): number | undefined => {
    const next = Number(raw)
    if (raw === '' || !Number.isFinite(next)) return undefined
    return step === 'any' ? next : Math.round(next)
  }
  const parsed = typed === undefined ? undefined : roundedOf(typed)
  const invalid = parsed !== undefined && outside(parsed, limits)

  useEffect(() => {
    if (!invalid) return undefined
    const timer = window.setTimeout(() => setAnnouncedFor(typed), MESSAGE_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [invalid, typed])

  const shown = invalid && announcedFor === typed
  return (
    <span className="relative block w-full min-w-0">
      <input
        id={id}
        type="number"
        title={title}
        className={`${CONTROL} ${invalid ? 'border-red-500!' : ''}`}
        value={typed ?? local}
        min={min}
        max={max}
        step={step}
        aria-invalid={invalid || undefined}
        aria-describedby={shown ? messageId : undefined}
        onChange={(event) => {
          const raw = event.target.value
          setTyped(raw)
          const next = roundedOf(raw)
          if (next !== undefined && !outside(next, limits)) change(next)
        }}
        onBlur={() => {
          setTyped(undefined)
          flush()
        }}
      />
      {shown ? (
        <span
          id={messageId}
          role="alert"
          className="absolute left-0 top-full z-20 mt-0.5 whitespace-nowrap rounded border border-red-500/50 bg-background px-1.5 py-0.5 text-xs text-red-300 shadow"
        >
          {limitText(limits)}
        </span>
      ) : null}
    </span>
  )
}
