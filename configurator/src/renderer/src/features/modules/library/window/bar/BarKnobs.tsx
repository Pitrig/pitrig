import { memo, useMemo } from 'react'

import { SliderField } from '@/components/form/slider-field'
import { cn } from '@/lib/utils'
import { t } from '@shared/ui-text'
import { SCHEMES } from '../../color-schemes'
import {
  fillsOf,
  inBlocks,
  naturalSize,
  paintsOf,
  settledBar,
  sizesOf,
  waysOf
} from '../../rev-bar/bar-steps'
import { orderName, sizeName, wayName } from '../../rev-bar/bar-texts'
import {
  BAR_AREAS,
  BAR_FLASHES,
  BAR_ORDERS,
  type RevBar
} from '../../rev-bar/rev-bar'
import { Pills } from '../Pills'
import { BarPresets } from './BarPresets'
import { BAR_TILES, BarTile, type BarPicture } from './BarTile'

const PERCENT_STEP = 5
const LATEST_BEGIN = 90
const NOTE = 'text-[11px] text-muted-foreground'

function Edge({
  label,
  color,
  value,
  max = 100,
  onChange
}: {
  label: string
  color: string
  value: number
  max?: number
  onChange: (value: number) => void
}): React.JSX.Element {
  return (
    <div className="flex max-w-md items-center gap-2">
      <span
        aria-hidden="true"
        className="size-2.5 flex-none rounded-full border border-white/15"
        style={{ background: color }}
      />
      <div className="min-w-0 flex-1">
        <SliderField
          label={label}
          value={value}
          min={0}
          max={max}
          step={PERCENT_STEP}
          suffix="%"
          commitOnEnter
          onChange={onChange}
        />
      </div>
    </div>
  )
}

export const BarKnobs = memo(function BarKnobs({
  bar,
  picture,
  onChange
}: {
  bar: RevBar
  picture: BarPicture
  onChange: (bar: RevBar) => void
}): React.JSX.Element {
  const { size, scheme } = picture
  const colors = SCHEMES[scheme]
  const ready = bar.order !== 'own'
  const paints = paintsOf(bar)
  const set = (change: Partial<RevBar>): void => onChange(settledBar({ ...bar, ...change }, size))
  const orders = useMemo(
    () => [
      ...BAR_ORDERS.map((order) => naturalBar(bar, { order }, size)),
      ready ? naturalBar(bar, { order: 'own' }, size) : bar
    ],
    [bar, ready, size]
  )
  const fills = useMemo(
    () => fillsOf(bar).map((fill) => settledBar({ ...bar, fill }, size)),
    [bar, size]
  )
  return (
    <div className="flex flex-col gap-4">
      <BarPresets
        title={t('modules.library.revBar.symmetrical')}
        together={false}
        bar={bar}
        picture={picture}
        onChange={onChange}
      />
      <BarPresets
        title={t('modules.library.revBar.together')}
        together
        bar={bar}
        picture={picture}
        onChange={onChange}
      />
      <h4 className="border-t pt-3 text-xs font-medium">{t('modules.library.revBar.own')}</h4>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="pb-1.5 text-muted-foreground">
          {t('modules.library.revBar.order')}
        </legend>
        <div className={BAR_TILES}>
          {orders.map((option) => (
            <BarTile
              key={option.order}
              picture={picture}
              group="bar-order"
              label={orderName(option.order, bar.mirror)}
              bar={option}
              checked={option.order === bar.order}
              onChoose={() => onChange(option)}
            />
          ))}
        </div>
        <label className={cn('flex items-center gap-2', !ready && 'hidden')}>
          <input
            type="checkbox"
            checked={bar.mirror}
            onChange={(event) => set({ mirror: event.target.checked })}
          />
          {t('modules.library.revBar.even')}
        </label>
      </fieldset>
      {ready ? (
        <>
          <Pills
            label={t('modules.library.revBar.area')}
            value={bar.area}
            pills={BAR_AREAS.map((value) => ({
              value,
              label: t(`modules.library.revBar.areas.${value}`)
            }))}
            onChange={(area) => onChange(naturalBar(bar, { area }, size))}
          />
          {bar.size === 'all' || bar.fill === 'beat' ? null : (
            <Pills
              label={t('modules.library.revBar.way')}
              value={bar.way}
              pills={waysOf(bar).map((value) => ({ value, label: wayName(bar, value) }))}
              onChange={(way) => set({ way })}
            />
          )}
          <Pills
            label={t('modules.library.revBar.size')}
            value={bar.size}
            pills={sizesOf(bar, size).map((value) => ({ value, label: sizeName(bar, value) }))}
            onChange={(value) => set({ size: value })}
          />
        </>
      ) : null}
      <fieldset className="flex flex-col gap-1.5">
        <legend className="pb-1.5 text-muted-foreground">{t('modules.library.revBar.fill')}</legend>
        <div className={BAR_TILES}>
          {fills.map((option) => (
            <BarTile
              key={option.fill}
              picture={picture}
              group="bar-fill"
              label={t(`modules.library.revBar.fills.${option.fill}.name`)}
              bar={option}
              checked={option.fill === bar.fill}
              onChoose={() => onChange(option)}
            />
          ))}
        </div>
        <p className={NOTE}>{t(`modules.library.revBar.fills.${bar.fill}.note`)}</p>
        {!ready && bar.fill === 'beat' && bar.own.length > 1 ? (
          <p className={NOTE}>{t('modules.library.revBar.ownOrderJoins')}</p>
        ) : null}
        <Edge
          label={t('modules.library.revBar.begin')}
          color={colors.go}
          value={bar.begin}
          max={LATEST_BEGIN}
          onChange={(begin) => set({ begin })}
        />
      </fieldset>
      <div className="flex flex-col gap-1.5">
        {paints.length > 0 ? (
          <Pills
            label={t('modules.library.revBar.paint')}
            value={bar.paint}
            pills={paints.map((value) => ({
              value,
              label: t(`modules.library.revBar.paints.${value}.name`)
            }))}
            onChange={(paint) => set({ paint })}
          />
        ) : (
          <span className="text-muted-foreground">{t('modules.library.revBar.paint')}</span>
        )}
        <p className={NOTE}>
          {t(`modules.library.revBar.paints.${paints.length > 0 ? bar.paint : 'together'}.note`)}
        </p>
        <Edge
          label={t('modules.library.revBar.warn')}
          color={colors.warn}
          value={bar.warn}
          onChange={(warn) => set({ warn, stop: Math.max(warn, bar.stop) })}
        />
        <Edge
          label={t('modules.library.revBar.stop')}
          color={colors.stop}
          value={bar.stop}
          onChange={(stop) => set({ stop, warn: Math.min(stop, bar.warn) })}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Pills
          label={t('modules.library.revBar.flash')}
          value={bar.flash}
          pills={BAR_FLASHES.map((value) => ({
            value,
            label: t(`modules.library.revBar.flashes.${value}.name`)
          }))}
          onChange={(flash) => set({ flash })}
        />
        <p className={NOTE}>{t(`modules.library.revBar.flashes.${bar.flash}.note`)}</p>
      </div>
    </div>
  )
})

function naturalBar(
  bar: RevBar,
  change: Partial<Pick<RevBar, 'order' | 'area'>>,
  panel: BarPicture['size']
): RevBar {
  const next: RevBar = { ...bar, ...change }
  const staysInBlocks = next.order !== 'own' && inBlocks(bar)
  return settledBar({ ...next, size: staysInBlocks ? bar.size : naturalSize(next) }, panel)
}
