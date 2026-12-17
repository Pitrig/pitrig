import { readLiveValue } from '@/features/telemetry/live-telemetry'
import { ANOTHER_GAME, NOT_ABOUT_A_GAME } from '@shared/problem-report'
import { TELEMETRY_GAMES, type TelemetryGame } from '@shared/telemetry-catalog'
import { t } from '@shared/ui-text'
import type { SelectOption } from '@/components/ui/select'

const GAME_CODES: readonly string[] = [ANOTHER_GAME, 'acc', 'iracing', 'lmu', 'ac', 'acevo']

export function gameOptions(): SelectOption<string>[] {
  return [
    { value: NOT_ABOUT_A_GAME, label: t('report.noGame') },
    ...(Object.keys(TELEMETRY_GAMES) as TelemetryGame[]).map((game) => ({
      value: game,
      label: TELEMETRY_GAMES[game]
    })),
    { value: ANOTHER_GAME, label: t('report.otherGame') }
  ]
}

export function runningGame(): string {
  const value = readLiveValue('session.game')
  if (!value.available || value.number === undefined) return NOT_ABOUT_A_GAME
  return GAME_CODES[value.number] ?? NOT_ABOUT_A_GAME
}
