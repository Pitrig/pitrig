import { useState } from 'react'

import { t } from '@shared/ui-text'
import { useFocusPopover } from '@/components/ui/use-focus-popover'
import { useMenuKeys } from '@/components/ui/use-menu-keys'
import { openFirstInstall } from '@/features/firmware-update/first-install/first-install-store'
import { ManualPortDialog } from './ManualPortDialog'

const WIDTH = 270

export function AddBoardMenu({ disabled }: { disabled: boolean }): React.JSX.Element {
  const { open, setOpen, trigger, popover, anchor } = useFocusPopover(WIDTH)
  const [choosingPort, setChoosingPort] = useState(false)
  const placed = open && anchor !== undefined
  const move = useMenuKeys(placed, popover)

  const run = (action: () => void): void => {
    trigger.current?.focus()
    setOpen(false)
    action()
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label={t('boards.add.label')}
        aria-haspopup="menu"
        aria-expanded={open}
        title={t('boards.add.label')}
        disabled={disabled}
        className="h-9 flex-none whitespace-nowrap rounded-lg border px-3 text-[13px] font-medium enabled:hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-45 group-data-narrow/boards:w-9 group-data-narrow/boards:px-0"
        onClick={() => setOpen(!open)}
      >
        <span className="group-data-narrow/boards:hidden">{t('boards.add.label')}</span>
        <span aria-hidden="true" className="hidden text-lg leading-none group-data-narrow/boards:inline">
          +
        </span>
      </button>
      {placed ? (
        <div
          ref={popover}
          role="menu"
          className="fixed right-5 z-50 rounded-lg border bg-popover p-[5px] text-[13px] text-popover-foreground shadow-xl"
          style={{ top: anchor.top, width: WIDTH }}
          onKeyDown={move}
        >
          <Entry
            label={t('boards.add.install')}
            hint={t('boards.add.installHint')}
            onClick={() => run(openFirstInstall)}
          />
          <Entry
            label={t('boards.add.choosePort')}
            hint={t('boards.add.choosePortHint')}
            onClick={() => run(() => setChoosingPort(true))}
          />
        </div>
      ) : null}
      {choosingPort ? <ManualPortDialog onClose={() => setChoosingPort(false)} /> : null}
    </>
  )
}

function Entry({
  label,
  hint,
  onClick
}: {
  label: string
  hint: string
  onClick: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      role="menuitem"
      className="block w-full rounded-md px-2.5 py-2 text-left outline-none hover:bg-muted focus-visible:bg-muted"
      onClick={onClick}
    >
      {label}
      <span className="block text-[11.5px] text-muted-foreground">{hint}</span>
    </button>
  )
}
