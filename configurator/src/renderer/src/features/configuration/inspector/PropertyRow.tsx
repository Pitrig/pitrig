import { InfoHint } from './InfoHint'
import { t } from '@shared/ui-text'

export interface PropertyMeta {
  hint?: string
  modified?: boolean
  onReset?: () => void
}

export function PropertyRow({
  label,
  controlId,
  hint,
  modified,
  onReset,
  block,
  children
}: PropertyMeta & {
  label: string
  controlId?: string
  block?: boolean
  children: React.ReactNode
}): React.JSX.Element {
  const name = (
    <span className="relative flex min-w-0 items-center gap-1 text-muted-foreground">
      <label htmlFor={controlId} className="min-w-0 line-clamp-2" title={label}>
        {label}
      </label>
      {hint ? <InfoHint text={hint} label={label} /> : null}
      {modified && onReset ? <ResetDot label={label} onReset={onReset} inGap={!block} /> : null}
    </span>
  )
  if (block) {
    return (
      <div className="space-y-1">
        {name}
        {children}
      </div>
    )
  }
  return (
    <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-2">
      {name}
      <div className="min-w-0">{children}</div>
    </div>
  )
}

function ResetDot({
  label,
  onReset,
  inGap
}: {
  label: string
  onReset: () => void
  inGap: boolean
}): React.JSX.Element {
  return (
    <button
      type="button"
      title={t('inspector.propertyRow.labelIsSetInThis', { label: label })}
      aria-label={t('inspector.propertyRow.clearLabel', { label: label })}
      className={`shrink-0 rounded-full hover:bg-muted ${inGap ? 'absolute -right-2 top-1/2 z-10 size-2 -translate-y-1/2 p-px' : 'size-3 p-[3px]'}`}
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        onReset()
      }}
    >
      <span className="block size-full rounded-full bg-sky-400" />
    </button>
  )
}
