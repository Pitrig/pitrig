import { Layers, Plus } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'

import { Button } from '@/components/ui/button'
import { MAXIMUM_SETTINGS } from '@shared/template-parts'
import type { DeviceConfiguration } from '@shared/device'
import { missingWidgetProblems, settingsProblems, type SettingsProblem } from '@shared/template-settings'
import { t } from '@shared/ui-text'
import { Group } from '@/components/form/Group'
import { Hint } from '@/components/form/fields'
import { useTemplateSettingsStore } from '../editor/template-settings'
import { addOption } from '../editor/template-settings-edits'
import { focusChoice, recordNow } from '../editor/template-settings-focus'
import { SettingCard } from './SettingCard'
import { describeProblem } from './settings-text'

export function TemplateSettingsSection({
  configuration
}: {
  configuration: DeviceConfiguration
}): React.JSX.Element {
  const options = useTemplateSettingsStore((state) => state.options)
  const setOptions = useTemplateSettingsStore((state) => state.setOptions)
  const base = useTemplateSettingsStore((state) => state.base) ?? configuration
  const deferredBase = useDeferredValue(base)
  const [result, setResult] = useState<{ options: unknown; list: SettingsProblem[] }>()
  const checked = result?.options === options ? result.list : undefined
  const missing = useMemo(() => missingWidgetProblems(deferredBase, options), [deferredBase, options])
  const problems = checked ?? missing

  const add = (): void => {
    const added = addOption(options, {
      option: t('templateSettings.card.newSetting', { number: options.length + 1 }),
      first: t('templateSettings.card.baseChoice'),
      second: t('templateSettings.card.newChoice', { number: 2 })
    })
    setOptions(() => added.options)
    focusChoice({ optionId: added.id, choiceId: 'c2' })
  }

  return (
    <Group
      id="TemplateSettings"
      title={t('templateSettings.section.title')}
      icon={Layers}
      summary={options.length > 0 ? t('templateSettings.section.summary', { count: options.length }) : undefined}
      hint={t('templateSettings.section.hint')}
      defaultOpen={options.length > 0}
    >
      {options.length === 0 ? <Hint>{t('templateSettings.section.empty')}</Hint> : null}
      {options.map((option) => (
        <SettingCard key={option.id} option={option} base={base} />
      ))}
      <div className="flex gap-2">
        <Button
          className="h-7 px-2"
          variant="outline"
          disabled={options.length >= MAXIMUM_SETTINGS}
          onClick={add}
        >
          <Plus aria-hidden className="mr-1 size-3.5" />
          {t('templateSettings.section.add')}
        </Button>
        {options.length > 0 ? (
          <Button
            className="h-7 px-2"
            variant="outline"
            onClick={() => {
              recordNow()
              setResult({
                options,
                list: settingsProblems(useTemplateSettingsStore.getState().base ?? configuration, options)
              })
            }}
          >
            {t('templateSettings.section.check')}
          </Button>
        ) : null}
      </div>
      {problems.length > 0 ? (
        <ul className="list-disc space-y-0.5 pl-4 text-amber-300">
          {problems.map((problem) => (
            <li key={`${problem.option}/${problem.choice}`}>{describeProblem(problem)}</li>
          ))}
        </ul>
      ) : checked ? (
        <p className="text-emerald-300">{t('templateSettings.section.checked')}</p>
      ) : null}
    </Group>
  )
}
