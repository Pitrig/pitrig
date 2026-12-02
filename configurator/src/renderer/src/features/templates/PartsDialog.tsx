import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ModalDialog } from '@/components/ui/modal-dialog'
import { Select } from '@/components/ui/select'
import {
  PART_SIDES,
  hasSlotParts,
  partChoiceProblem,
  type PagePlace,
  type PartChoice,
  type PartSide,
  type TemplateParts
} from '@shared/template-parts'
import { t } from '@shared/ui-text'

const PLACE_LABELS = {
  left: 'templates.partsDialog.left',
  right: 'templates.partsDialog.right',
  off: 'templates.partsDialog.off'
} as const satisfies Record<PagePlace, string>

function PartRow({
  name,
  value,
  places,
  onChange
}: {
  name: string
  value: PagePlace
  places: readonly PagePlace[]
  onChange: (place: PagePlace) => void
}): React.JSX.Element {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="min-w-0 truncate">{name}</span>
      <Select
        className="h-7 w-32 flex-none"
        aria-label={name}
        value={value}
        options={places.map((place) => ({ value: place, label: t(PLACE_LABELS[place]) }))}
        onChange={(place) => onChange(place as PagePlace)}
      />
    </div>
  )
}

export function PartsDialog({
  name,
  parts,
  onPick,
  onClose
}: {
  name: string
  parts: TemplateParts
  onPick: (choice: PartChoice) => void
  onClose: () => void
}): React.JSX.Element {
  const [choice, setChoice] = useState<PartChoice>(() => structuredClone(parts.defaults))
  const problem = partChoiceProblem(parts, choice)
  const slotted = hasSlotParts(parts)
  return (
    <ModalDialog label={t('templates.partsDialog.label')} className="flex max-h-[85vh] w-[26rem] flex-col gap-3 overflow-y-auto p-4" onClose={onClose}>
      <div className="space-y-1">
        <h2 className="text-sm font-semibold text-foreground">
          {t(slotted ? 'templates.partsDialog.title' : 'templates.partsDialog.titleSettings', { name })}
        </h2>
        {slotted ? (
          <p className="text-muted-foreground">{t('templates.partsDialog.hint', { maximum: parts.per_side })}</p>
        ) : null}
      </div>
      {slotted ? (
      <>
      <div className="space-y-1.5">
        <h3 className="text-[11px] font-medium uppercase text-muted-foreground">{t('templates.partsDialog.pages')}</h3>
        {parts.pages.map((part) => (
          <PartRow
            key={part.id}
            name={part.name}
            value={choice.pages[part.id] ?? 'off'}
            places={[...PART_SIDES, 'off']}
            onChange={(place) => setChoice((current) => ({ ...current, pages: { ...current.pages, [part.id]: place } }))}
          />
        ))}
      </div>
      <div className="space-y-1.5">
        <h3 className="text-[11px] font-medium uppercase text-muted-foreground">{t('templates.partsDialog.popUps')}</h3>
        {parts.alerts.map((part) => (
          <PartRow
            key={part.id}
            name={part.name}
            value={choice.alerts[part.id] ?? 'left'}
            places={PART_SIDES}
            onChange={(place) => setChoice((current) => ({ ...current, alerts: { ...current.alerts, [part.id]: place as PartSide } }))}
          />
        ))}
      </div>
      </>
      ) : null}
      {parts.options?.length ? (
        <div className="space-y-1.5">
          <h3 className="text-[11px] font-medium uppercase text-muted-foreground">{t('templates.partsDialog.settings')}</h3>
          {parts.options.map((option) => (
            <div key={option.id} className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate">{option.name}</span>
              <Select
                className="h-7 w-40 flex-none"
                aria-label={option.name}
                value={choice.options?.[option.id] ?? option.choices[0]?.id ?? ''}
                options={option.choices.map((entry) => ({ value: entry.id, label: entry.name }))}
                onChange={(id) => setChoice((current) => ({ ...current, options: { ...current.options, [option.id]: id } }))}
              />
            </div>
          ))}
        </div>
      ) : null}
      {problem ? <p className="text-amber-300">{problem}</p> : null}
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>{t('common.cancel')}</Button>
        <Button disabled={problem !== undefined} onClick={() => onPick(choice)}>{t('templates.dashboardSection.use')}</Button>
      </div>
    </ModalDialog>
  )
}
