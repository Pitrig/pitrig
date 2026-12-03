import { PLUGIN_SILENCE_MS } from '@shared/telemetry-bridge'
import { compareVersions } from '@shared/version-compare'
import { t } from '@shared/ui-text'
import { useBridgeStore } from '@/features/telemetry/bridge-store'
import { useUpdateStore } from './update-store'
import { pluginAnswers } from './update-all-game'
import type { StepResult } from './update-all-steps'

const SILENCE_MS = PLUGIN_SILENCE_MS + 1_000
const RESTART_LIMIT_MS = 45_000

export async function updatePluginStep(): Promise<StepResult> {
  const simhub = useUpdateStore.getState().status?.simhub
  if (!simhub) return { state: 'skipped', message: t('updates.simhub.noSimHubFound') }
  if (simhub.pluginState === 'unknown') {
    return { state: 'skipped', message: t('updates.simhub.noBundledPlugin') }
  }
  if (simhub.pluginState === 'current' && !oldPluginRuns(simhub.bundledPlugin)) {
    return { state: 'done', message: simhub.plugin }
  }
  const result = await window.pitrig.installSimHubPlugin({ closeSimHub: true })
  if (result.outcome !== 'installed') {
    return { state: 'failed', message: result.message ?? t('updates.simhub.copyFailedPlain') }
  }
  if (simhub.running) await pluginReturns()
  return { state: 'done', message: simhub.bundledPlugin }
}

async function pluginReturns(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, SILENCE_MS))
  await pluginAnswers(RESTART_LIMIT_MS)
}

function oldPluginRuns(bundled: string | undefined): boolean {
  const running = useBridgeStore.getState().status.plugin?.version
  return running !== undefined && bundled !== undefined && compareVersions(running, bundled) === -1
}
