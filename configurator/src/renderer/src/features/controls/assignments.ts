import type { DeviceConfiguration } from '@shared/device'
import { tidyControls } from '@/features/configuration/dashboard-editor'
import { mutateDraftConfiguration } from '@/features/device/draft/mutate-draft'
import { keyOf, type ActionTarget } from './action-targets'
import { applyOption, attachIn, detachIn, takeOverIn, type Problem } from './assign-operations'
import type { Chip } from './assign-model'
import { tidyInputs } from './inputs-document'

export type { Problem } from './assign-operations'

function changeDraft(
  change: (configuration: DeviceConfiguration) => Problem | undefined
): Problem | undefined {
  let problem: Problem | undefined
  mutateDraftConfiguration((configuration) => {
    const before = JSON.stringify(configuration)
    problem = change(configuration)
    if (problem) return false
    tidyInputs(configuration)
    tidyControls(configuration)
    return JSON.stringify(configuration) !== before
  })
  return problem
}

export function attach(target: ActionTarget, id: string): Problem | undefined {
  return changeDraft((configuration) => attachIn(configuration, target, keyOf(target), id))
}

export function detach(target: ActionTarget, chip: Chip): void {
  changeDraft((configuration) => {
    detachIn(configuration, keyOf(target), chip)
    return undefined
  })
}

export function takeOver(target: ActionTarget, id: string): Problem | undefined {
  return changeDraft((configuration) => takeOverIn(configuration, target, keyOf(target), id))
}

export function setRowOption(
  key: string,
  change: { wrap?: boolean; repeat?: boolean; held?: boolean }
): void {
  changeDraft((configuration) => {
    applyOption(configuration, key, change)
    return undefined
  })
}
