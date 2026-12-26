import { cn } from '@/lib/utils'
import { t } from '@shared/ui-text'
import type { ShownGroup } from '../library-store'
import { groupName, type GroupCount } from './item-search'
import { PILL_OFF, PILL_ON } from './Pills'

export function GroupList({
  groups,
  value,
  onChange,
  onCustom
}: {
  groups: readonly GroupCount[]
  value: ShownGroup | undefined
  onChange: (group: ShownGroup) => void
  onCustom: () => void
}): React.JSX.Element {
  return (
    <div className="flex w-44 flex-none flex-col gap-3 overflow-y-auto border-r p-3">
      <div
        role="group"
        aria-label={t('modules.library.window.groups')}
        className="flex flex-col gap-0.5"
      >
        {groups.map(({ group, count }) => (
          <button
            key={group}
            type="button"
            aria-pressed={group === value}
            className={cn(
              'flex min-h-7 items-center justify-between gap-2 rounded-md border border-transparent px-2 py-1 text-left text-xs',
              group === value ? PILL_ON : PILL_OFF
            )}
            onClick={() => onChange(group)}
          >
            <span>{groupName(group)}</span>
            <span className="flex-none text-[10px] text-muted-foreground">{count}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        className="rounded-md border border-dashed p-2 text-left hover:bg-white/5"
        onClick={onCustom}
      >
        <span className="block text-xs font-medium">{t('modules.library.window.custom')}</span>
        <span className="block pt-0.5 text-[10px] text-muted-foreground">
          {t('modules.library.window.customNote')}
        </span>
      </button>
    </div>
  )
}
