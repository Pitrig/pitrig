import { useState } from 'react'

import { cn } from '@/lib/utils'
import { t } from '@shared/ui-text'
import { looksFor, lookOf, SET_FLAGS, type SetFlag, type SetLook } from '../flag-looks'
import { flagName, lookName, lookNote } from '../flag-texts'
import { withEveryFlag, type SetLooks } from '../sets/set-plan'
import type { SetChoice } from '../sets/set-types'
import { FlagView, LookTiles, type FlagPicture } from './LookTiles'
import { Pills } from './Pills'

const CHIP = 'rounded border px-1.5 py-0.5 text-[11px] hover:bg-white/5'

function FlagRow({
  picture,
  flag,
  look,
  on,
  open,
  onSwitch,
  onOpen,
  onLook
}: {
  picture: FlagPicture
  flag: SetFlag
  look: SetLook
  on: boolean
  open: boolean
  onSwitch: (on: boolean) => void
  onOpen: () => void
  onLook: (look: SetLook) => void
}): React.JSX.Element {
  const { kind } = picture.set
  return (
    <div className="rounded-md border p-2">
      <div className="flex items-center gap-2">
        <div className={cn('flex-none', kind === 'panel' ? 'w-12' : 'w-32', !on && 'opacity-35')}>
          <FlagView picture={picture} flag={flag} look={look} />
        </div>
        <label className="flex min-w-0 flex-1 items-center gap-2">
          <input
            type="checkbox"
            checked={on}
            onChange={(event) => onSwitch(event.target.checked)}
          />
          <span className="min-w-0">
            <span className="block leading-4">{flagName(flag)}</span>
            <span className="block truncate text-[11px] text-muted-foreground">
              {lookName(kind, look)}
            </span>
          </span>
        </label>
        <button
          type="button"
          aria-expanded={open}
          aria-label={`${flagName(flag)}: ${t('modules.library.setWindow.changeLook')}`}
          className={cn(CHIP, 'flex-none')}
          onClick={onOpen}
        >
          {open ? t('modules.library.setWindow.fold') : t('modules.library.setWindow.changeLook')}
        </button>
      </div>
      {open ? <LookTiles picture={picture} flag={flag} value={look} onChange={onLook} /> : null}
    </div>
  )
}

export function SetFlags({
  picture,
  choice,
  looks,
  onChange
}: {
  picture: FlagPicture
  choice: SetChoice
  looks: SetLooks
  onChange: (choice: SetChoice, shown?: SetFlag) => void
}): React.JSX.Element {
  const [open, setOpen] = useState<SetFlag | null>(null)
  const { kind } = picture.set
  const on = SET_FLAGS.filter((flag) => choice.flags[flag])
  const same = Object.keys(choice.looks).length === 0
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground">
          {t('modules.library.setWindow.flagsOn', { on: on.length, total: SET_FLAGS.length })}
        </span>
        <button type="button" className={CHIP} onClick={() => onChange(withEveryFlag(choice, true))}>
          {t('modules.library.setWindow.allFlags')}
        </button>
        <button
          type="button"
          className={CHIP}
          onClick={() => onChange(withEveryFlag(choice, false))}
        >
          {t('modules.library.setWindow.noFlags')}
        </button>
      </div>
      <Pills
        label={t('modules.library.setWindow.oneLook')}
        value={same ? (choice.look ?? 'classic') : undefined}
        pills={looksFor(kind).map((look) => ({
          value: look as SetLook,
          label: lookName(kind, look),
          title: lookNote(kind, look)
        }))}
        onChange={(look) => onChange({ ...choice, look, looks: {} }, on[0])}
      />
      <div
        className={cn(
          'grid items-start gap-1.5',
          kind === 'panel' ? 'grid-cols-2' : 'grid-cols-1'
        )}
      >
        {SET_FLAGS.map((flag) => (
          <FlagRow
            key={flag}
            picture={picture}
            flag={flag}
            look={looks[flag] ?? lookOf(kind, flag)}
            on={choice.flags[flag]}
            open={open === flag}
            onOpen={() => setOpen(open === flag ? null : flag)}
            onSwitch={(lit) =>
              onChange(
                { ...choice, flags: { ...choice.flags, [flag]: lit } },
                lit ? flag : undefined
              )
            }
            onLook={(look) =>
              onChange(
                {
                  ...choice,
                  flags: { ...choice.flags, [flag]: true },
                  looks: { ...choice.looks, [flag]: look }
                },
                flag
              )
            }
          />
        ))}
      </div>
      <p className="text-[11px] leading-4 text-muted-foreground">
        {kind === 'panel'
          ? t('modules.library.setWindow.panelNote')
          : t('modules.library.setWindow.stripNote')}
      </p>
    </div>
  )
}
