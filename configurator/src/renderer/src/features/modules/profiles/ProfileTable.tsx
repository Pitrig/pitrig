import { Plus } from 'lucide-react'

import { RemoveButton } from '@/components/form/edit-buttons'
import { Select, type SelectOption } from '@/components/ui/select'
import {
  MAXIMUM_LED_PROFILE_CHOICES,
  type LedProfileChoice,
  type LedProfilesConfiguration
} from '@shared/configuration-schema'
import { choiceFor } from '@shared/led-profiles'
import { t } from '@shared/ui-text'
import {
  carChoice,
  carsFor,
  choiceLabel,
  gameLabel,
  gamesFor,
  nextGame,
  useDrivenCar,
  type DrivenCar
} from './game-choices'
import { changeChoices, setFallback } from './profile-document'

const ADD = 'flex h-7 items-center gap-1 rounded-md border px-2 hover:bg-white/5 disabled:opacity-40'
const HEAD = 'pb-1 pr-2 text-left font-normal text-muted-foreground'
const CELL = 'py-0.5 pr-2'

function replaceChoice(at: number, next: LedProfileChoice): void {
  changeChoices((choices) => choices.map((choice, index) => (index === at ? next : choice)))
}

function ChoiceRow({
  choice,
  at,
  choices,
  profiles,
  driven
}: {
  choice: LedProfileChoice
  at: number
  choices: readonly LedProfileChoice[]
  profiles: readonly SelectOption<number>[]
  driven: DrivenCar
}): React.JSX.Element {
  const { game = '', car = '', profile = 1 } = choice
  const label = choiceLabel(choice)
  const cars = carsFor(choices, game, driven)
  const taken = (wantedGame: string, wantedCar: string): boolean =>
    choiceFor(
      choices.filter((other) => other !== choice),
      wantedGame,
      wantedCar
    ) !== undefined
  return (
    <tr>
      <td className={CELL}>
        <Select
          className="w-full"
          aria-label={t('modules.profiles.game')}
          value={game}
          options={gamesFor(choices, driven).map((id) => ({
            value: id,
            label: gameLabel(id),
            disabled: taken(id, '')
          }))}
          onChange={(id) => replaceChoice(at, { game: id, profile })}
        />
      </td>
      <td className={CELL}>
        <Select
          className="w-full"
          aria-label={t('modules.profiles.car')}
          value={car}
          options={[
            { value: '', label: t('modules.profiles.anyCar'), disabled: taken(game, '') },
            ...cars.map((entry) => ({
              value: entry.car ?? '',
              label: entry.car_name || (entry.car ?? ''),
              disabled: taken(game, entry.car ?? '')
            }))
          ]}
          onChange={(id) => {
            const chosen = cars.find((entry) => entry.car === id)
            replaceChoice(at, chosen ? { ...chosen, profile } : { game, profile })
          }}
        />
      </td>
      <td className={CELL}>
        <Select
          className="w-full"
          aria-label={t('modules.profiles.profileFor', { game: label })}
          value={profile}
          options={profiles}
          onChange={(number) => replaceChoice(at, { ...choice, profile: number })}
        />
      </td>
      <td>
        <RemoveButton
          label={t('modules.profiles.removeRow', { game: label })}
          onClick={() => changeChoices((all) => all.filter((_, index) => index !== at))}
        />
      </td>
    </tr>
  )
}

export function ProfileTable({
  settings
}: {
  settings: LedProfilesConfiguration
}): React.JSX.Element {
  const driven = useDrivenCar()
  const { choices = [], fallback = 1, profiles = [] } = settings
  const options = profiles.map(({ name = '' }, at) => ({ value: at + 1, label: name }))
  const everythingElse = t('modules.profiles.everythingElse')
  const full = choices.length >= MAXIMUM_LED_PROFILE_CHOICES
  const game = nextGame(choices, driven)
  const newCar = driven.car !== '' && !choiceFor(choices, driven.game, driven.car)
  const add = (choice: LedProfileChoice): void => changeChoices((all) => [...all, choice])
  return (
    <div className="flex flex-col gap-2">
      <table className="w-full table-fixed text-xs">
        <thead>
          <tr>
            <th scope="col" className={HEAD}>{t('modules.profiles.game')}</th>
            <th scope="col" className={HEAD}>{t('modules.profiles.car')}</th>
            <th scope="col" className={HEAD}>{t('modules.profiles.profile')}</th>
            <td className="w-8" />
          </tr>
        </thead>
        <tbody>
          {choices.map((choice, at) => (
            <ChoiceRow
              key={at}
              choice={choice}
              at={at}
              choices={choices}
              profiles={options}
              driven={driven}
            />
          ))}
          <tr>
            <th scope="row" colSpan={2} className={`${CELL} text-left font-normal`}>
              {everythingElse}
            </th>
            <td className={CELL}>
              <Select
                className="w-full"
                aria-label={t('modules.profiles.profileFor', { game: everythingElse })}
                value={fallback}
                options={options}
                onChange={setFallback}
              />
            </td>
            <td />
          </tr>
        </tbody>
      </table>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={full || game === undefined}
          className={ADD}
          onClick={() => game && add({ game, profile: fallback })}
        >
          <Plus aria-hidden="true" className="size-3" />
          {t('modules.profiles.addGame')}
        </button>
        {newCar ? (
          <button
            type="button"
            disabled={full}
            className={ADD}
            onClick={() => add(carChoice(driven, fallback))}
          >
            <Plus aria-hidden="true" className="size-3" />
            {t('modules.profiles.addCurrent', { car: choiceLabel(carChoice(driven, 1)) })}
          </button>
        ) : (
          <span className="text-muted-foreground">{t('modules.profiles.driveToAdd')}</span>
        )}
      </div>
    </div>
  )
}
