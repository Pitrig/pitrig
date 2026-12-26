import { memo, useMemo } from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { t } from '@shared/ui-text'
import type { LayerRefusal } from '../device-layers'
import type { FittedItem } from '../place/item-fit'
import { LampView } from '../play/LampView'
import { beatingStory, changingStory, demoStory, type LampStory } from '../play/lamp-story'
import { refusalText } from './library-actions'

function storyOf(
  { demo, looks, group, changes }: FittedItem['item'],
  late: boolean
): LampStory {
  if (looks) return beatingStory(demo, late)
  return changes ? changingStory(demo) : demoStory(demo, group === 'idle')
}

export const ItemCard = memo(function ItemCard({
  fitted,
  name,
  late,
  refused,
  replaces = false,
  onAdd,
  onAdjust
}: {
  fitted: FittedItem
  name: string
  late: boolean
  refused?: LayerRefusal
  replaces?: boolean
  onAdd: (fitted: FittedItem, name: string) => void
  onAdjust?: (item: string) => void
}): React.JSX.Element {
  const { item, card, size } = fitted
  const story = useMemo(() => storyOf(item, late), [item, late])
  return (
    <article className="flex min-w-0 flex-col gap-1.5 rounded-lg border bg-card p-2">
      <LampView parts={card} size={size} story={story} />
      <div className="min-w-0 flex-1">
        <h4 className="text-xs font-medium leading-4">{name}</h4>
        <p
          className={cn(
            'pt-0.5 text-[11px] leading-4',
            refused ? 'text-amber-300' : 'text-muted-foreground'
          )}
        >
          {refused ? refusalText(refused) : item.note}
        </p>
        {replaces && !refused ? (
          <p className="pt-0.5 text-[11px] leading-4 text-amber-300">
            {t('modules.library.window.replacesSame')}
          </p>
        ) : null}
      </div>
      <div className="flex gap-1">
        <Button
          variant="outline"
          className="h-7 min-w-0 flex-1 px-2"
          disabled={refused !== undefined}
          aria-label={t('modules.library.window.addNamed', { name })}
          onClick={() => onAdd(fitted, name)}
        >
          {t('common.add')}
        </Button>
        {onAdjust ? (
          <Button
            variant="outline"
            className="h-7 px-2"
            aria-label={t('modules.library.window.adjustNamed', { name })}
            onClick={() => onAdjust(item.id)}
          >
            {t('modules.library.window.adjust')}
          </Button>
        ) : null}
      </div>
    </article>
  )
})
