import { ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo } from 'react'

import { Button } from '@/components/ui/button'
import { confirmAction } from '@/components/ui/confirm-store'
import { Select } from '@/components/ui/select'
import { allWidgetsOf } from '@shared/configuration-access'
import type { DeviceConfiguration } from '@shared/device'
import { MAXIMUM_CHOICES, type TemplateOption } from '@shared/template-parts'
import { firstPageOf } from '@shared/template-settings'
import { t } from '@shared/ui-text'
import { MAXIMUM_TEMPLATE_NAME } from '@shared/templates'
import { TextInput } from '@/components/form/fields'
import { useTemplateSettingsStore } from '../editor/template-settings'
import { focusChoice, setStartPage } from '../editor/template-settings-focus'
import {
  addChoice,
  removeChoice,
  removeOption,
  updateChoice,
  updateOption
} from '../editor/template-settings-edits'

function loopPages(base: DeviceConfiguration): { id: string; pages: number[] }[] {
  const slots: { id: string; pages: number[] }[] = []
  for (const widget of allWidgetsOf(base)) {
    if (widget.type !== 'slot' || widget.id === undefined) continue
    const pages = (widget.pages ?? [])
      .map((page, index) => ({ page, index }))
      .filter(({ page }) => page.in_loop !== false && page.trigger === undefined)
      .map(({ index }) => index)
    if (pages.length > 1) slots.push({ id: widget.id, pages })
  }
  return slots
}

function StartPages({
  option,
  choiceId,
  base
}: {
  option: TemplateOption
  choiceId: string
  base: DeviceConfiguration
}): React.JSX.Element | null {
  const slots = useMemo(() => loopPages(base), [base])
  const choice = option.choices.find((entry) => entry.id === choiceId)
  if (!choice || slots.length === 0) return null
  const changed = slots.filter((slot) => firstPageOf(choice, slot.id) !== undefined).length
  return (
    <details className="group border-t pt-1.5" open={changed > 0}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-muted-foreground">
        <span className="flex items-center gap-1">
          <ChevronRight aria-hidden className="size-3.5 transition-transform group-open:rotate-90" />
          {t('templateSettings.card.startPages')}
        </span>
        {changed > 0 ? (
          <span className="text-[11px]">{t('templateSettings.card.changes', { count: changed })}</span>
        ) : null}
      </summary>
      <div className="mt-1 space-y-1">
        {slots.map((slot) => (
          <div key={slot.id} className="flex items-center justify-between gap-2">
            <span className="min-w-0 truncate text-muted-foreground">
              {t('templateSettings.card.startsOn', { slot: slot.id })}
            </span>
            <Select
              className="h-7 w-32 flex-none"
              aria-label={t('templateSettings.card.startsOn', { slot: slot.id })}
              value={firstPageOf(choice, slot.id) ?? -1}
              options={[
                { value: -1, label: t('templateSettings.card.firstPage') },
                ...slot.pages.slice(1).map((index) => ({
                  value: index,
                  label: t('templateSettings.card.page', { number: index + 1 })
                }))
              ]}
              onChange={(page) => setStartPage(slot.id, page < 0 ? undefined : page)}
            />
          </div>
        ))}
      </div>
    </details>
  )
}

export function SettingCard({
  option,
  base
}: {
  option: TemplateOption
  base: DeviceConfiguration
}): React.JSX.Element {
  const setOptions = useTemplateSettingsStore((state) => state.setOptions)
  const focus = useTemplateSettingsStore((state) => state.focus)
  const focused = focus?.optionId === option.id ? focus.choiceId : undefined

  const remove = async (): Promise<void> => {
    const message = t('templateSettings.card.confirmDelete', { name: option.name })
    if (!(await confirmAction(message, { danger: true }))) return
    if (focused) focusChoice(undefined)
    setOptions((options) => removeOption(options, option.id))
  }

  return (
    <div className="space-y-1.5 rounded-md border p-2">
      <div className="flex items-center gap-1.5">
        <div className="min-w-0 flex-1">
          <TextInput
            value={option.name}
            onChange={(name) =>
              setOptions((options) =>
                updateOption(options, option.id, (current) => ({
                  ...current,
                  name: name.slice(0, MAXIMUM_TEMPLATE_NAME)
                }))
              )
            }
          />
        </div>
        <Button
          className="h-7 flex-none px-2 text-red-400 hover:text-red-300"
          variant="outline"
          aria-label={t('templateSettings.card.deleteSetting', { name: option.name })}
          onClick={() => void remove()}
        >
          <Trash2 aria-hidden className="size-3.5" />
        </Button>
      </div>
      {option.choices.map((choice, index) => (
        <div
          key={choice.id}
          className={`flex items-center gap-1.5 rounded-md px-1 py-0.5 ${focused === choice.id ? 'bg-violet-500/15' : ''}`}
        >
          <div className="min-w-0 flex-1" title={index === 0 ? t('templateSettings.card.baseHint') : undefined}>
            <TextInput
              value={choice.name}
              onChange={(name) =>
                setOptions((options) =>
                  updateChoice(options, option.id, choice.id, (current) => ({
                    ...current,
                    name: name.slice(0, MAXIMUM_TEMPLATE_NAME)
                  }))
                )
              }
            />
          </div>
          <span className="w-16 flex-none text-right text-[11px] text-muted-foreground">
            {index === 0
              ? t('templateSettings.card.base')
              : t('templateSettings.card.changes', { count: choice.patches.length })}
          </span>
          {index > 0 ? (
            <>
              <Button
                className="h-7 flex-none px-2"
                variant="outline"
                disabled={focused === choice.id}
                title={t('templateSettings.card.edit')}
                onClick={() => focusChoice({ optionId: option.id, choiceId: choice.id })}
              >
                <Pencil aria-hidden className="size-3.5" />
                <span className="sr-only">{t('templateSettings.card.edit')}</span>
              </Button>
              <Button
                className="h-7 flex-none px-2 text-red-400 hover:text-red-300"
                variant="outline"
                aria-label={t('templateSettings.card.deleteChoice', { name: choice.name })}
                onClick={() => {
                  if (focused === choice.id) focusChoice(undefined)
                  setOptions((options) => removeChoice(options, option.id, choice.id))
                }}
              >
                <Trash2 aria-hidden className="size-3.5" />
              </Button>
            </>
          ) : (
            <Button
              className="h-7 flex-none px-2"
              variant="outline"
              disabled={!focus}
              onClick={() => focusChoice(undefined)}
            >
              {t('templateSettings.card.show')}
            </Button>
          )}
        </div>
      ))}
      {focused ? <StartPages option={option} choiceId={focused} base={base} /> : null}
      <Button
        className="h-7 px-2"
        variant="outline"
        disabled={option.choices.length >= MAXIMUM_CHOICES}
        onClick={() =>
          setOptions(
            (options) =>
              addChoice(
                options,
                option.id,
                t('templateSettings.card.newChoice', { number: option.choices.length + 1 })
              ).options
          )
        }
      >
        <Plus aria-hidden className="mr-1 size-3.5" />
        {t('templateSettings.card.addChoice')}
      </Button>
    </div>
  )
}
