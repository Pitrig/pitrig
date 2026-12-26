import { useId } from 'react'

import { CONTROL } from '@/components/form/fields'
import { PropertyRow } from '@/components/form/PropertyRow'
import { t } from '@shared/ui-text'
import { putInGroup } from './group-commands'
import { GroupSelect } from './GroupSelect'

export function GroupField({
  output,
  indices,
  group,
  mixed = false
}: {
  output: number
  indices: readonly number[]
  group: string | undefined
  mixed?: boolean
}): React.JSX.Element {
  const id = useId()
  const label = t('modules.layerGroups.group')
  return (
    <PropertyRow
      label={mixed ? t('modules.multiEffectEditor.labelMixed', { label }) : label}
      controlId={id}
      hint={t('modules.hints.effect.group')}
    >
      <GroupSelect
        id={id}
        className={CONTROL}
        mixed={mixed}
        value={group || undefined}
        onChange={(choice) => putInGroup(output, indices, choice)}
      />
    </PropertyRow>
  )
}
