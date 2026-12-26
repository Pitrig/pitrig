import { MAXIMUM_LED_EFFECTS, MAXIMUM_LED_SPRITES } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { lookOf, SET_FLAGS, type LampKind } from '../flag-looks'
import { flagName } from '../flag-texts'
import { withinLimits, type SetCost as Cost, type SetLooks } from '../sets/set-plan'
import { FLAGS_PART, type SetChoice } from '../sets/set-types'

function overLimit({ layers, pictures }: Cost): string {
  return pictures > MAXIMUM_LED_SPRITES
    ? t('modules.library.setWindow.tooManyPictures', {
        count: pictures,
        most: MAXIMUM_LED_SPRITES
      })
    : t('modules.library.setWindow.tooManyLayers', { count: layers, most: MAXIMUM_LED_EFFECTS })
}

export function SetCost({
  kind,
  choice,
  looks,
  cost,
  onSimplify
}: {
  kind: LampKind
  choice: SetChoice
  looks: SetLooks
  cost: Cost
  onSimplify?: () => void
}): React.JSX.Element {
  const fits = withinLimits(cost)
  const plainer = SET_FLAGS.filter(
    (flag) =>
      choice.parts[FLAGS_PART] &&
      choice.flags[flag] &&
      !choice.looks[flag] &&
      looks[flag] !== lookOf(kind, flag, choice.look)
  )
  return (
    <div className="flex flex-col gap-1 text-[11px] leading-4 text-muted-foreground">
      <p>
        {t('modules.library.setWindow.cost', {
          layers: cost.layers,
          mostLayers: MAXIMUM_LED_EFFECTS,
          pictures: cost.pictures,
          mostPictures: MAXIMUM_LED_SPRITES
        })}
      </p>
      {fits && plainer.length > 0 ? (
        <p>
          {t('modules.library.setWindow.simpler', { flags: plainer.map(flagName).join(', ') })}
        </p>
      ) : null}
      {fits ? null : (
        <div className="flex flex-col items-start gap-1 text-amber-300">
          <p>
            {overLimit(cost)} {onSimplify ? null : t('modules.library.setWindow.makeLighter')}
          </p>
          {onSimplify ? (
            <button
              type="button"
              className="rounded border px-1.5 py-0.5 text-foreground hover:bg-white/5"
              onClick={onSimplify}
            >
              {t('modules.library.setWindow.simplify')}
            </button>
          ) : null}
        </div>
      )}
    </div>
  )
}
