import { Pencil } from 'lucide-react'
import { useState } from 'react'

import { arrayOf } from '@shared/configuration-access'
import { MAXIMUM_OWN_FIELDS, type OwnField } from '@shared/configuration-schema'
import { bindingOf } from '@shared/own-fields'
import { t } from '@shared/ui-text'
import { EmptyState, PageSection } from '@/app/workspace/PageShell'
import { RemoveButton } from '@/components/form/edit-buttons'
import { Button } from '@/components/ui/button'
import { confirmAction } from '@/components/ui/confirm-store'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { OwnFieldDialog } from './OwnFieldDialog'
import { OwnFieldValue, PluginSideNote } from './OwnFieldValue'
import { usePluginSide } from './own-answers'
import { canAddOwnField, readersOf, removeOwnField } from './own-field-draft'
import { kindLabel, sourceLabel } from './own-field-text'
import { useOwnFieldsWatched } from './own-watch'

export function OwnFieldsSection(): React.JSX.Element {
  const draft = useDraftStore((state) => state.draft)
  const [opened, setOpened] = useState<{ field?: OwnField }>()
  const side = usePluginSide()
  useOwnFieldsWatched()
  const fields = arrayOf(draft?.own_fields)
  const full = fields.length >= MAXIMUM_OWN_FIELDS

  return (
    <PageSection
      title={t('ownFields.category')}
      description={t('ownFields.intro')}
      actions={
        <Button
          variant="outline"
          disabled={!canAddOwnField(draft)}
          title={full ? t('ownFields.tooMany', { count: MAXIMUM_OWN_FIELDS }) : undefined}
          onClick={() => setOpened({})}
        >
          {t('ownFields.add')}
        </Button>
      }
      className="px-0 pb-0"
    >
      {fields.length === 0 ? (
        <div className="px-4 pb-4">
          <EmptyState title={t('ownFields.emptyTitle')}>{t('ownFields.emptyText')}</EmptyState>
        </div>
      ) : (
        <>
          <div className="px-4 pb-3 empty:hidden">
            <PluginSideNote side={side} />
          </div>
          <table className="w-full border-collapse border-t text-left">
            <thead className="text-[11px] text-muted-foreground">
              <tr>
                <th className="px-4 py-1.5 font-medium">{t('protocol.catalogSection.field')}</th>
                <th className="w-2/5 px-2 py-1.5 font-medium">{t('ownFields.from')}</th>
                <th className="w-1/5 px-2 py-1.5 font-medium">{t('protocol.catalogSection.value')}</th>
                <th className="px-2 py-1.5 font-medium">{t('ownFields.use')}</th>
                <th className="w-20 px-4 py-1.5" />
              </tr>
            </thead>
            <tbody>
              {fields.map((field) => (
                <FieldRow
                  key={field.id}
                  field={field}
                  readers={readersOf(draft, bindingOf(field))}
                  onEdit={() => setOpened({ field })}
                />
              ))}
            </tbody>
          </table>
        </>
      )}
      {opened ? <OwnFieldDialog field={opened.field} onClose={() => setOpened(undefined)} /> : null}
    </PageSection>
  )
}

function FieldRow({
  field,
  readers,
  onEdit
}: {
  field: OwnField
  readers: number
  onEdit: () => void
}): React.JSX.Element {
  const { id, name = '', expression } = field
  const remove = async (): Promise<void> => {
    const agreed =
      readers === 0 || (await confirmAction(t('ownFields.removeUsed', { name }), { danger: true }))
    if (agreed) removeOwnField(id)
  }
  return (
    <tr className="border-t align-top">
      <td className="px-4 py-2">
        <span className="block font-medium text-foreground">{name}</span>
        <span className="block text-[11px] text-muted-foreground">{kindLabel(field)}</span>
      </td>
      <td className="px-2 py-2">
        <span className="line-clamp-3 font-mono text-[11px] break-all" title={expression}>
          {expression}
        </span>
        <span className="block text-[11px] text-muted-foreground">{sourceLabel(field)}</span>
      </td>
      <td className="px-2 py-2">
        <OwnFieldValue field={field} />
      </td>
      <td className="px-2 py-2 text-muted-foreground">
        {readers === 0 ? t('ownFields.unused') : t('ownFields.used', { count: readers })}
      </td>
      <td className="px-4 py-2">
        <span className="flex justify-end gap-1">
          <button
            type="button"
            aria-label={t('ownFields.edit', { name })}
            title={t('ownFields.edit', { name })}
            className="flex-none rounded-md border p-1.5 text-muted-foreground hover:text-foreground"
            onClick={onEdit}
          >
            <Pencil aria-hidden className="size-3" />
          </button>
          <RemoveButton label={t('ownFields.remove', { name })} onClick={() => void remove()} />
        </span>
      </td>
    </tr>
  )
}
