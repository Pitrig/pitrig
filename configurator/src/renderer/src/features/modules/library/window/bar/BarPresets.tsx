import { useMemo } from 'react'

import { t } from '@shared/ui-text'
import { settledBar } from '../../rev-bar/bar-steps'
import { BAR_PRESETS, sameBar, type RevBar } from '../../rev-bar/rev-bar'
import { BAR_TILES, BarTile, type BarPicture } from './BarTile'

export function BarPresets({
  title,
  together,
  bar,
  picture,
  onChange
}: {
  title: string
  together: boolean
  bar: RevBar
  picture: BarPicture
  onChange: (bar: RevBar) => void
}): React.JSX.Element {
  const { size } = picture
  const presets = useMemo(
    () =>
      BAR_PRESETS.filter((preset) => preset.together === together).map((preset) => ({
        id: preset.id,
        bar: settledBar(preset.bar, size)
      })),
    [size, together]
  )
  const chosen = presets.find((preset) => sameBar(bar, preset.bar))
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="pb-1.5 text-xs font-medium">{title}</legend>
      <div className={BAR_TILES}>
        {presets.map((preset) => (
          <BarTile
            key={preset.id}
            picture={picture}
            group="bar-ready"
            label={t(`modules.library.bars.${preset.id}.name`)}
            bar={preset.bar}
            withGear
            checked={preset === chosen}
            onChoose={() => onChange({ ...preset.bar, own: bar.own })}
          />
        ))}
      </div>
      {chosen ? (
        <p className="text-[11px] text-muted-foreground">
          {t(`modules.library.bars.${chosen.id}.note`)}
        </p>
      ) : null}
    </fieldset>
  )
}
