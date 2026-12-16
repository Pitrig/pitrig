import { t } from '@shared/ui-text'
import { Button } from '@/components/ui/button'
import { Select, type SelectOption } from '@/components/ui/select'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { CONTROL } from '@/features/configuration/inspector/fields'
import { cn } from '@/lib/utils'
import { guideTargetsOf, type ActionGroup, type ActionRow as Row } from './action-rows'
import { keyOf } from './action-targets'
import { ActionRow } from './ActionRow'
import { hasInput } from './assign-model'
import { arm, reveal, startGuide, useAssignStore } from './assign-store'
import { boardKeysOf } from './board-keys'

function groupTitle(key: ActionGroup['key']): string {
  return t(`controls.groups.${key}`)
}

export function ActionGroups({
  groups,
  listening,
  onFocus
}: {
  groups: readonly ActionGroup[]
  listening: boolean
  onFocus: (row: Row | undefined) => void
}): React.JSX.Element {
  const draft = useDraftStore((state) => state.draft)
  const revealed = useAssignStore((state) => state.revealed)
  const guiding = useAssignStore((state) => state.guide !== undefined)
  const visible = (row: Row): boolean => row.shown || revealed.includes(row.key)
  const hidden: SelectOption<string>[] = groups.flatMap((group) =>
    group.rows
      .filter((row) => !visible(row))
      .map((row) => ({ value: row.key, label: `${groupTitle(group.key)} — ${row.title}` }))
  )
  const unassigned = guideTargetsOf(draft).some((target) => !hasInput(draft, keyOf(target)))
  const rows = groups.flatMap((group) => group.rows)
  const ready = listening || boardKeysOf(draft).length > 0
  return (
    <div className="space-y-4">
      {groups.map((group, index) => {
        const shown = group.rows.filter(visible)
        if (shown.length === 0) return null
        return (
          <section key={group.key} className="space-y-0.5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-2 pb-1">
              <h4
                className={cn(
                  'text-[11px] font-semibold uppercase tracking-wide text-muted-foreground',
                  group.key === 'gone' ? 'text-amber-400' : undefined
                )}
              >
                {groupTitle(group.key)}
              </h4>
              {index === 0 && unassigned && !guiding ? (
                <Button variant="outline" disabled={!ready} onClick={startGuide}>
                  {t('controls.assign.guideStart')}
                </Button>
              ) : null}
            </div>
            {shown.map((row) => (
              <ActionRow key={row.key} row={row} listening={listening} onFocus={onFocus} />
            ))}
          </section>
        )
      })}
      {hidden.length > 0 ? (
        <div className="px-2">
          <Select<string>
            className={cn(CONTROL, 'w-64')}
            aria-label={t('controls.assign.otherAction')}
            placeholder={t('controls.assign.otherAction')}
            value=""
            options={hidden}
            onChange={(key) => {
              const row = rows.find((candidate) => candidate.key === key)
              if (!row) return
              reveal(key)
              if (ready) arm(row)
            }}
          />
        </div>
      ) : null}
    </div>
  )
}
