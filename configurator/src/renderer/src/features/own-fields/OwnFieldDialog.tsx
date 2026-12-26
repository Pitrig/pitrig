import { useState } from 'react'
import { createPortal } from 'react-dom'

import {
  MAXIMUM_OWN_FIELDS,
  type OwnField,
  type OwnFieldSource
} from '@shared/configuration-schema'
import type { FoundProperty } from '@shared/telemetry-bridge'
import { t } from '@shared/ui-text'
import { Button } from '@/components/ui/button'
import { ModalDialog } from '@/components/ui/modal-dialog'
import { Pills } from '@/features/modules/library/window/Pills'
import { OwnFieldValue, PluginSideNote } from './OwnFieldValue'
import { PropertySearch } from './PropertySearch'
import { useIsChoosing, usePluginSide } from './own-answers'
import { saveOwnField } from './own-field-draft'
import {
  EXPRESSION_BYTES,
  fieldOf,
  formOf,
  isComplete,
  isTooLong,
  nameOf,
  useTrial,
  type OwnFieldForm
} from './own-field-form'
import { KIND_CHOICES, RATE_CHOICES, SOURCE_CHOICES, lastPartOf } from './own-field-text'

export function OwnFieldDialog({
  field,
  onClose,
  onSaved
}: {
  field?: OwnField
  onClose: () => void
  onSaved?: (binding: string) => void
}): React.JSX.Element {
  const [form, setForm] = useState(() => formOf(field))
  const [isFull, setFull] = useState(false)
  const change = (next: Partial<OwnFieldForm>): void => setForm((held) => ({ ...held, ...next }))
  const trial = useTrial(form)
  const side = usePluginSide()
  const choosing = useIsChoosing(trial)
  const title = field ? t('ownFields.dialog.edit') : t('ownFields.dialog.new')
  const pick = ({ name, letter }: FoundProperty): void =>
    setForm((held) => ({
      ...held,
      expression: name,
      letter: KIND_CHOICES.some(({ value }) => value === letter) ? letter : held.letter,
      name: held.name === '' || held.name === lastPartOf(held.expression) ? lastPartOf(name) : held.name
    }))
  const takeFrom = (source: OwnFieldSource): void => {
    const isFormula = source !== 'property' && form.source !== 'property'
    if (source !== form.source) change(isFormula ? { source } : { source, expression: '' })
  }
  const save = (): void => {
    const binding = saveOwnField(fieldOf(form), field?.id)
    setFull(binding === undefined)
    if (binding === undefined) return
    onSaved?.(binding)
    onClose()
  }

  return createPortal(
    <ModalDialog
      label={title}
      className="flex max-h-[92vh] w-[38rem] max-w-[95vw] flex-col"
      onClose={onClose}
    >
      <h2 className="flex-none px-4 pt-4 text-sm font-semibold text-foreground">{title}</h2>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        <Pills
          label={t('ownFields.dialog.source')}
          value={form.source}
          pills={SOURCE_CHOICES}
          onChange={takeFrom}
        />
        <div className="space-y-1.5">
          <h3 className="text-muted-foreground">
            {form.source === 'property' ? t('ownFields.dialog.property') : t('ownFields.dialog.formula')}
          </h3>
          {form.source === 'property' ? (
            <PropertySearch
              value={form.expression}
              onType={(expression) => change({ expression })}
              onPick={pick}
            />
          ) : (
            <FormulaText form={form} onChange={(expression) => change({ expression })} />
          )}
          {isTooLong(form) ? (
            <p role="alert" className="text-red-400">
              {t('ownFields.problem.tooLong', { bytes: EXPRESSION_BYTES })}
            </p>
          ) : null}
          <PluginSideNote side={side} />
        </div>
        {trial && side === 'ready' ? (
          <p aria-live="polite" className="flex gap-2 rounded-md border bg-muted/20 px-2 py-1.5">
            {choosing ? (
              <span className="text-muted-foreground">{t('ownFields.search.choose')}</span>
            ) : (
              <>
                <span className="flex-none text-muted-foreground">{t('ownFields.dialog.now')}</span>
                <OwnFieldValue field={trial} />
              </>
            )}
          </p>
        ) : null}
        <Pills
          label={t('ownFields.dialog.kind')}
          value={form.letter}
          pills={KIND_CHOICES}
          onChange={(letter) => change({ letter })}
        />
        <Pills
          label={t('ownFields.dialog.rate')}
          value={form.rate}
          pills={RATE_CHOICES}
          onChange={(rate) => change({ rate })}
        />
        <label className="block space-y-1 text-muted-foreground">
          <span>{t('ownFields.dialog.name')}</span>
          <input
            className="h-8 w-full rounded-md border bg-background px-2 text-xs text-foreground"
            placeholder={nameOf(form)}
            value={form.name}
            onChange={(event) => change({ name: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && isComplete(form)) save()
            }}
          />
        </label>
      </div>
      {isFull ? (
        <p role="alert" className="flex-none px-4 pb-3 text-red-400">
          {t('ownFields.tooMany', { count: MAXIMUM_OWN_FIELDS })}
        </p>
      ) : null}
      <footer className="flex flex-none justify-end gap-2 border-t px-4 py-3">
        <Button variant="outline" onClick={onClose}>{t('common.cancel')}</Button>
        <Button disabled={!isComplete(form)} onClick={save}>
          {field ? t('ownFields.dialog.save') : t('ownFields.dialog.add')}
        </Button>
      </footer>
    </ModalDialog>,
    document.body
  )
}

function FormulaText({
  form,
  onChange
}: {
  form: OwnFieldForm
  onChange: (value: string) => void
}): React.JSX.Element {
  return (
    <>
      <textarea
        data-autofocus
        aria-label={t('ownFields.dialog.formula')}
        className="block w-full resize-y rounded-md border bg-background px-2 py-1.5 font-mono text-xs leading-5 text-foreground"
        rows={5}
        spellCheck={false}
        value={form.expression}
        onChange={(event) => onChange(event.target.value)}
      />
      <p className="text-muted-foreground">
        {t('ownFields.dialog.formulaHint')}
        {form.source === 'javascript' ? ` ${t('ownFields.dialog.returnHint')}` : null}
      </p>
    </>
  )
}
