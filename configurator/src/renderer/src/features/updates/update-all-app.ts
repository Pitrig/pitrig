import type { AppUpdateStatus } from '@shared/app-updates'
import { t } from '@shared/ui-text'
import { gameProblem } from './update-all-game'
import { installAppUpdate, useUpdateStore } from './update-store'
import type { StepResult } from './update-all-steps'

const STALLED_AFTER_MS = 90_000

const SETTLED: readonly AppUpdateStatus['state'][] = ['current', 'available', 'ready', 'failed']

export async function updateAppStep(): Promise<StepResult> {
  const status = useUpdateStore.getState().status
  if (!status?.enabled) return { state: 'skipped', message: t('updates.all.notOffered') }
  const app = await settled()
  if (!app) return { state: 'failed', message: t('updates.all.downloadStalled') }
  switch (app.state) {
    case 'ready': {
      const problem = await gameProblem()
      if (problem !== undefined) return { state: 'failed', message: problem }
      return (await installAppUpdate(true))
        ? { state: 'restarting' }
        : { state: 'failed', message: t('updates.all.appNotInstalled') }
    }
    case 'available':
      return {
        state: 'failed',
        message: t('updates.all.downloadByHand', { version: app.latest ?? '' })
      }
    case 'failed':
      return { state: 'failed', message: app.error ?? t('updates.section.checkFailed') }
    default:
      return { state: 'done', message: app.current }
  }
}

function settled(): Promise<AppUpdateStatus | undefined> {
  return new Promise((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let stop = (): void => undefined
    const finish = (app?: AppUpdateStatus): void => {
      clearTimeout(timer)
      stop()
      resolve(app)
    }
    const look = (): void => {
      const app = useUpdateStore.getState().status?.app
      if (app && SETTLED.includes(app.state)) finish(app)
      else {
        clearTimeout(timer)
        timer = setTimeout(() => finish(), STALLED_AFTER_MS)
      }
    }
    stop = useUpdateStore.subscribe(look)
    look()
  })
}
