import type { OwnField } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'

export function OwnFieldNote({
  field,
  onEdit
}: {
  field: OwnField | undefined
  onEdit: () => void
}): React.JSX.Element {
  if (!field) {
    return (
      <span role="status" className="block text-[11px] leading-4 text-amber-400">
        {t('ownFields.undefined')}
      </span>
    )
  }
  return (
    <span className="flex items-baseline gap-2 text-[11px] leading-4">
      <span className="min-w-0 flex-1 truncate font-mono" title={field.expression}>
        {field.expression}
      </span>
      <button
        type="button"
        className="max-w-[50%] flex-none truncate text-sky-300 underline underline-offset-2"
        onClick={onEdit}
      >
        {t('ownFields.edit', { name: field.name ?? '' })}
      </button>
    </span>
  )
}
