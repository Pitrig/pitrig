import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, EyeOff, Folder } from 'lucide-react'

import type { LedGroup } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { switchGroup } from './group-commands'
import { ICON_BUTTON } from './row-style'
import { SectionTail, type SectionProps } from './SectionHeader'

export function GroupHeader({
  group,
  hiddenIn,
  selected,
  first,
  last,
  onFold,
  onSelect,
  onMove,
  ...tail
}: SectionProps & {
  group: LedGroup
  hiddenIn: string | undefined
  selected: boolean
  first: boolean
  last: boolean
  onSelect: () => void
  onMove: (step: 1 | -1) => void
}): React.JSX.Element {
  const { section, folded } = tail
  const name = section.label
  const rules = (group.conditions ?? []).length
  const switchLabel = t('modules.layerGroups.switchNamed', { name })
  const foldLabel = folded ? t('layers.layerList.unfold') : t('layers.layerList.fold')
  return (
    <div
      className={`mt-1 flex items-center gap-1 rounded px-1 py-0.5 ${selected ? 'bg-sky-500/15' : 'hover:bg-white/5'}`}
    >
      <button
        type="button"
        aria-expanded={!folded}
        aria-label={foldLabel}
        title={foldLabel}
        className="flex h-7 w-4 flex-none items-center justify-center text-muted-foreground"
        onClick={onFold}
      >
        {folded ? <ChevronRight className="size-3" /> : <ChevronDown className="size-3" />}
      </button>
      <input
        type="checkbox"
        aria-label={switchLabel}
        title={switchLabel}
        className="size-3.5 flex-none"
        checked={group.enabled ?? true}
        onChange={(event) => switchGroup(name, event.target.checked)}
      />
      <button
        type="button"
        aria-pressed={selected}
        className="flex min-w-0 flex-1 items-center gap-1 text-left text-xs font-medium"
        onClick={onSelect}
      >
        <Folder aria-hidden="true" className="size-3.5 flex-none text-violet-400" />
        <span className="truncate">{name}</span>
        <span className="flex-none text-[10px] text-muted-foreground">
          · {section.indices.length}
        </span>
        {rules > 0 ? (
          <span className="flex-none text-[10px] text-amber-400/70">
            {t('modules.layerGroups.ruleCount', { count: rules })}
          </span>
        ) : null}
        {hiddenIn === undefined ? null : (
          <span
            role="img"
            aria-label={t('modules.profiles.hiddenIn', { name: hiddenIn })}
            title={t('modules.profiles.hiddenIn', { name: hiddenIn })}
            className="flex-none text-muted-foreground"
          >
            <EyeOff aria-hidden="true" className="size-3.5" />
          </span>
        )}
      </button>
      <SectionTail {...tail} />
      <button
        type="button"
        aria-label={t('modules.layerGroups.moveUp', { name })}
        disabled={first}
        className={ICON_BUTTON}
        onClick={() => onMove(-1)}
      >
        <ArrowUp className="size-3.5" />
      </button>
      <button
        type="button"
        aria-label={t('modules.layerGroups.moveDown', { name })}
        disabled={last}
        className={ICON_BUTTON}
        onClick={() => onMove(1)}
      >
        <ArrowDown className="size-3.5" />
      </button>
    </div>
  )
}
