import { ArrowLeft, ArrowRight, Plus, Trash2 } from 'lucide-react'
import { flushSync } from 'react-dom'

import { NameInput } from '@/components/form/fields'
import {
  LED_PROFILE_NAME_CAPACITY,
  MAXIMUM_LED_PROFILES,
  type LedGroup,
  type LedProfile
} from '@shared/configuration-schema'
import { showsInProfile } from '@shared/led-profiles'
import { t } from '@shared/ui-text'
import { ICON_BUTTON } from '../layers/row-style'
import { addProfile, moveProfile, removeProfile, renameProfile, showGroupIn } from './profile-document'

const NAME_CELL = 'sticky left-0 z-10 bg-background py-1 pr-3 text-left font-normal'

function moveWithFocus(button: HTMLElement, number: number, step: 1 | -1): void {
  const { action } = button.dataset
  const head = button.closest('th')
  const next = step === 1 ? head?.nextElementSibling : head?.previousElementSibling
  flushSync(() => moveProfile(number, step))
  const same = next?.querySelector<HTMLElement>(`[data-action="${action}"]:enabled`)
  const target = same ?? next?.querySelector<HTMLElement>('[data-action]:enabled')
  target?.focus()
}

function ProfileHead({
  number,
  name,
  last
}: {
  number: number
  name: string
  last: boolean
}): React.JSX.Element {
  const actions = [
    {
      id: 'earlier',
      label: t('modules.profiles.moveEarlier', { name }),
      Icon: ArrowLeft,
      disabled: number === 1,
      run: (button: HTMLElement) => moveWithFocus(button, number, -1)
    },
    {
      id: 'later',
      label: t('modules.profiles.moveLater', { name }),
      Icon: ArrowRight,
      disabled: last,
      run: (button: HTMLElement) => moveWithFocus(button, number, 1)
    },
    {
      id: 'remove',
      label: t('modules.profiles.remove', { name }),
      Icon: Trash2,
      disabled: false,
      run: () => removeProfile(number)
    }
  ]
  return (
    <div className="flex w-28 flex-col items-center gap-0.5">
      <NameInput
        aria-label={t('modules.profiles.nameOf', { number })}
        value={name}
        capacity={LED_PROFILE_NAME_CAPACITY}
        onCommit={(next) => renameProfile(number, next)}
      />
      <span className="flex">
        {actions.map(({ id, label, Icon, disabled, run }) => (
          <button
            key={id}
            type="button"
            data-action={id}
            aria-label={label}
            title={label}
            disabled={disabled}
            className={ICON_BUTTON}
            onClick={(event) => run(event.currentTarget)}
          >
            <Icon aria-hidden="true" className="size-3.5" />
          </button>
        ))}
      </span>
    </div>
  )
}

export function ProfileGrid({
  profiles,
  groups
}: {
  profiles: readonly LedProfile[]
  groups: readonly LedGroup[]
}): React.JSX.Element {
  return (
    <div className="overflow-x-auto">
      <table className="text-xs">
        <thead>
          <tr>
            <th scope="col" className={`${NAME_CELL} align-bottom text-muted-foreground`}>
              {t('modules.profiles.layerGroup')}
            </th>
            {profiles.map(({ name = '' }, at) => (
              <th key={at} scope="col" className="px-1 pb-1 align-top font-normal">
                <ProfileHead number={at + 1} name={name} last={at === profiles.length - 1} />
              </th>
            ))}
            {profiles.length < MAXIMUM_LED_PROFILES ? (
              <td className="px-1 align-top">
                <button
                  type="button"
                  className="flex h-7 items-center gap-1 whitespace-nowrap rounded-md border px-2 hover:bg-white/5"
                  onClick={addProfile}
                >
                  <Plus aria-hidden="true" className="size-3" />
                  {t('modules.profiles.add')}
                </button>
              </td>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => (
            <tr key={group.id} className="border-t">
              <th scope="row" className={`${NAME_CELL} max-w-48 truncate`} title={group.id}>
                {group.id}
              </th>
              {profiles.map(({ name = '' }, at) => (
                <td key={at} className="px-1 py-1 text-center">
                  <input
                    type="checkbox"
                    className="size-3.5 align-middle"
                    aria-label={t('modules.profiles.groupInProfile', { group: group.id ?? '', name })}
                    checked={showsInProfile(group, at + 1)}
                    onChange={(event) => showGroupIn(group.id ?? '', at + 1, event.target.checked)}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
