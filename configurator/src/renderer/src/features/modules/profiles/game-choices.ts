import {
  CAR_ID_CAPACITY,
  GAME_ID_CAPACITY,
  type LedProfileChoice
} from '@shared/configuration-schema'
import { choiceFor } from '@shared/led-profiles'
import { SIMHUB_GAMES } from '@shared/simhub-data'
import { textBytes, trimToBytes } from '@shared/value-format'
import { useBridgeStore } from '@/features/telemetry/bridge-store'

export interface DrivenCar {
  game: string
  car: string
  carName: string
}

export function gameLabel(id: string): string {
  return SIMHUB_GAMES.find((game) => game.id === id)?.label ?? id
}

export function choiceLabel({ game = '', car, car_name: carName }: LedProfileChoice): string {
  return car ? `${gameLabel(game)} · ${carName || car}` : gameLabel(game)
}

export function useDrivenCar(): DrivenCar {
  const game = useBridgeStore(({ status }) => status.plugin?.game ?? '')
  const car = useBridgeStore(({ status }) => status.plugin?.car ?? '')
  const carName = useBridgeStore(({ status }) => status.plugin?.carName ?? '')
  return { game: textBytes(game) < GAME_ID_CAPACITY ? game : '', car, carName }
}

export function gamesFor(
  choices: readonly LedProfileChoice[],
  driven: DrivenCar
): readonly string[] {
  const named = choices.map(({ game = '' }) => game)
  const known = SIMHUB_GAMES.map(({ id }) => id)
  return [...new Set([...known, ...named, driven.game])].filter(Boolean)
}

export function nextGame(
  choices: readonly LedProfileChoice[],
  driven: DrivenCar
): string | undefined {
  const free = (game: string): boolean => game !== '' && !choiceFor(choices, game, '')
  return free(driven.game) ? driven.game : gamesFor(choices, driven).find(free)
}

export function carChoice({ game, car, carName }: DrivenCar, profile: number): LedProfileChoice {
  const name = trimToBytes(carName, CAR_ID_CAPACITY - 1)
  return { game, car, ...(name && name !== car ? { car_name: name } : {}), profile }
}

export function carsFor(
  choices: readonly LedProfileChoice[],
  game: string,
  driven: DrivenCar
): readonly LedProfileChoice[] {
  const listed = choices.filter((choice) => choice.game === game && choice.car)
  const here = driven.game === game && driven.car && !choiceFor(listed, game, driven.car)
  return here ? [...listed, carChoice(driven, 1)] : listed
}
