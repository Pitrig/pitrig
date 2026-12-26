import { Select } from '@/components/ui/select'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { t } from '@shared/ui-text'
import { hasRoomForGroup, NEW_GROUP, type GroupChoice } from './group-names'

const MIXED = -1
const NONE = 0
const NOTHING = '—'

export function GroupSelect({
  id,
  className,
  title,
  value,
  mixed = false,
  onChange
}: {
  id?: string
  className?: string
  title?: string
  value: GroupChoice
  mixed?: boolean
  onChange: (choice: GroupChoice) => void
}): React.JSX.Element {
  const groups = useDraftStore((state) => state.draft?.led_groups)
  const names = (groups ?? []).map(({ id: name = '' }) => name)
  const fresh = names.length + 1
  const known = value === NEW_GROUP ? fresh : names.indexOf(value ?? '') + 1
  return (
    <Select
      id={id}
      className={className}
      title={title}
      aria-label={id ? undefined : t('modules.layerGroups.group')}
      placeholder={NOTHING}
      value={mixed ? MIXED : known}
      options={[
        { value: NONE, label: t('modules.layerGroups.none') },
        ...names.map((name, at) => ({ value: at + 1, label: name })),
        { value: fresh, label: t('modules.layerGroups.new'), disabled: !hasRoomForGroup(groups) }
      ]}
      onChange={(at) => onChange(at === NONE ? undefined : (names[at - 1] ?? NEW_GROUP))}
    />
  )
}
