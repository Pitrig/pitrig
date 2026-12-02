import { Layers } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { focusChoice } from '../editor/template-settings-focus'
import { useTemplateSettingsStore } from '../editor/template-settings'
import { describeStructural } from './settings-text'
import { t } from '@shared/ui-text'

export function ChoiceBanner(): React.JSX.Element | null {
  const focus = useTemplateSettingsStore((state) => state.focus)
  const options = useTemplateSettingsStore((state) => state.options)
  const structural = useTemplateSettingsStore((state) => state.structural)
  if (!focus) return null
  const option = options.find((entry) => entry.id === focus.optionId)
  const choice = option?.choices.find((entry) => entry.id === focus.choiceId)
  const lost = describeStructural(structural)
  const choices = options.flatMap((entry) =>
    entry.choices.slice(1).map((other) => ({
      value: `${entry.id}/${other.id}`,
      label: `${entry.name}: ${other.name}`
    }))
  )
  return (
    <div className="flex-none space-y-1 rounded-md border border-violet-400/40 bg-violet-500/10 px-3 py-2 text-xs text-violet-100">
      <div className="flex flex-wrap items-center gap-2">
        <Layers aria-hidden className="size-4 flex-none text-violet-300" />
        <span className="min-w-0 flex-1 truncate font-medium">
          {t('templateSettings.banner.editing', {
            setting: option?.name ?? '',
            choice: choice?.name ?? ''
          })}
        </span>
        <Select
          className="h-7 w-48 flex-none"
          aria-label={t('templateSettings.banner.switch')}
          value={`${focus.optionId}/${focus.choiceId}`}
          options={choices}
          onChange={(value) => {
            const [optionId = '', choiceId = ''] = value.split('/')
            focusChoice({ optionId, choiceId })
          }}
        />
        <Button className="h-7 flex-none px-2" variant="outline" onClick={() => focusChoice(undefined)}>
          {t('templateSettings.banner.back')}
        </Button>
      </div>
      <p className="text-violet-200/80">{t('templateSettings.banner.hint')}</p>
      {lost ? <p className="text-amber-300">{lost}</p> : null}
    </div>
  )
}
