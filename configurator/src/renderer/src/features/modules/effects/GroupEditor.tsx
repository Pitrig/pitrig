import { Folder, Ungroup } from 'lucide-react'

import { LED_GROUP_ID_CAPACITY, type LedGroup } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { CheckboxField, IdField } from '@/components/form/fields'
import { Group } from '@/components/form/Group'
import { changeGroup, renameGroup, switchGroup, ungroup } from '../layers/group-commands'
import { ProfileTicks } from '../profiles/ProfileTicks'
import { Subsection } from '../Subsection'
import { applyHold, applyMatch, changeGroupRules } from './gate-rules'
import { GateRules } from './GateRules'
import { HoldField } from './HoldField'

export function GroupEditor({ group }: { group: LedGroup }): React.JSX.Element {
  const { id = '', conditions = [] } = group
  return (
    <Group id="LedLayerGroup" title={id} icon={Folder} hint={t('modules.hints.effect.group')} defaultOpen>
      <IdField
        label={t('device.infoPage.name')}
        value={id}
        capacity={LED_GROUP_ID_CAPACITY}
        onCommit={(name) => renameGroup(id, name)}
      />
      <CheckboxField
        label={t('modules.layerGroups.on')}
        checked={group.enabled ?? true}
        onChange={(on) => switchGroup(id, on)}
      />
      <ProfileTicks group={group} />
      <Subsection title={t('modules.effectGate.whenItPaints')}>
        {conditions.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">{t('modules.layerGroups.noRules')}</p>
        ) : null}
        <GateRules
          owner={group}
          rules={conditions}
          least={0}
          onChange={(change, addedHold) =>
            changeGroup(id, (next) => changeGroupRules(next, change, addedHold))
          }
          onMatch={(match) => changeGroup(id, (next) => applyMatch(next, match))}
        />
        {conditions.length > 0 ? (
          <HoldField
            owner={group}
            onChange={(value) => changeGroup(id, (next) => applyHold(next, value))}
          />
        ) : null}
      </Subsection>
      <button
        type="button"
        title={t('modules.layerGroups.ungroupNote')}
        className="flex items-center gap-1 rounded border px-2 py-1 text-xs hover:bg-white/5"
        onClick={() => ungroup(id)}
      >
        <Ungroup aria-hidden="true" className="size-3.5" /> {t('modules.layerGroups.ungroup')}
      </button>
    </Group>
  )
}
