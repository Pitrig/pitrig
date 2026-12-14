import { t } from '@shared/ui-text'
import { useBridgeStore } from '@/features/telemetry/bridge-store'
import { useUpdateStore } from './update-store'

const PLUGIN_ANSWERS_WITHIN_MS = 12_000
const LOOK_INTERVAL_MS = 500

export function gameRuns(): boolean {
  return useBridgeStore.getState().status.plugin?.playing === true
}

export async function gameProblem(): Promise<string | undefined> {
  const simHubRuns = useUpdateStore.getState().status?.simhub?.running === true
  if (simHubRuns && !(await pluginAnswers(PLUGIN_ANSWERS_WITHIN_MS))) {
    return t('updates.all.pluginSilent')
  }
  return gameRuns() ? t('updates.all.gameRuns') : undefined
}

export async function pluginAnswers(withinMs: number): Promise<boolean> {
  const until = Date.now() + withinMs
  while (useBridgeStore.getState().status.plugin === undefined) {
    if (Date.now() >= until) return false
    await new Promise((resolve) => setTimeout(resolve, LOOK_INTERVAL_MS))
  }
  return true
}
