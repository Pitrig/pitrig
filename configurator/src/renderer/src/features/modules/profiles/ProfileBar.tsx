import { useState } from 'react'
import { createPortal } from 'react-dom'

import { useDraftStore } from '@/features/device/draft/draft-store'
import { t } from '@shared/ui-text'
import { PILL, PILL_OFF, Pills } from '../library/window/Pills'
import { showProfile, useShownProfile } from './profile-view'
import { ProfilesWindow } from './ProfilesWindow'

export function ProfileBar(): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const profiles = useDraftStore((state) => state.draft?.led_profiles?.profiles) ?? []
  const shown = useShownProfile()
  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
      {profiles.length > 0 ? (
        <Pills
          label={t('modules.profiles.profile')}
          value={String(shown)}
          pills={profiles.map(({ name = '' }, at) => ({
            value: String(at + 1),
            label: name,
            title: t('modules.profiles.shownHint')
          }))}
          onChange={(number) => showProfile(Number(number))}
        />
      ) : null}
      <button
        type="button"
        title={t('modules.profiles.openHint')}
        className={`${PILL} ${PILL_OFF}`}
        onClick={() => setOpen(true)}
      >
        {t('modules.profiles.open')}
      </button>
      {open ? createPortal(<ProfilesWindow onClose={() => setOpen(false)} />, document.body) : null}
    </div>
  )
}
