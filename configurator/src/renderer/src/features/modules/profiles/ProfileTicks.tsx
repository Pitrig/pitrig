import { CheckboxField } from '@/components/form/fields'
import { useDraftStore } from '@/features/device/draft/draft-store'
import type { LedGroup } from '@shared/configuration-schema'
import { showsInProfile } from '@shared/led-profiles'
import { t } from '@shared/ui-text'
import { Subsection } from '../Subsection'
import { showGroupIn } from './profile-document'

export function ProfileTicks({ group }: { group: LedGroup }): React.JSX.Element | null {
  const profiles = useDraftStore((state) => state.draft?.led_profiles?.profiles) ?? []
  if (profiles.length === 0) return null
  return (
    <Subsection title={t('modules.profiles.showsIn')}>
      {profiles.map(({ name = '' }, at) => (
        <CheckboxField
          key={at}
          label={name}
          checked={showsInProfile(group, at + 1)}
          onChange={(on) => showGroupIn(group.id ?? '', at + 1, on)}
        />
      ))}
    </Subsection>
  )
}
