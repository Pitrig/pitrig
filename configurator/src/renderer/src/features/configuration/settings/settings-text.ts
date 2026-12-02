import { hasStructuralChange, type SettingsProblem, type StructuralChange } from '@shared/template-settings'
import { t } from '@shared/ui-text'

const LISTED = 4

function listed(ids: readonly string[]): string {
  const shown = ids.slice(0, LISTED).join(', ')
  return ids.length > LISTED ? `${shown}, …` : shown
}

export function describeProblem(problem: SettingsProblem): string {
  if (problem.widgets) {
    return t('templateSettings.problem.missing', {
      setting: problem.option,
      choice: problem.choice,
      widgets: listed(problem.widgets)
    })
  }
  return t('templateSettings.problem.invalid', {
    setting: problem.option,
    choice: problem.choice,
    error: problem.error ?? ''
  })
}

export function describeStructural(change: StructuralChange): string | undefined {
  if (!hasStructuralChange(change)) return undefined
  const parts = [
    ...(change.added.length > 0
      ? [t('templateSettings.banner.added', { ids: listed(change.added) })]
      : []),
    ...(change.removed.length > 0
      ? [t('templateSettings.banner.removed', { ids: listed(change.removed) })]
      : []),
    ...(change.other ? [t('templateSettings.banner.other')] : [])
  ]
  return t('templateSettings.banner.lost', { changes: parts.join('; ') })
}
