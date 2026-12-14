export type UpdateAllStep = 'app' | 'plugin' | 'board'

export const UPDATE_ALL_STEPS: readonly UpdateAllStep[] = ['app', 'plugin', 'board']

export interface StepResult {
  state: 'done' | 'skipped' | 'failed' | 'restarting'
  message?: string
}
