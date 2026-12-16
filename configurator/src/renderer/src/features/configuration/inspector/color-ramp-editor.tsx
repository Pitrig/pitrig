import { Plus, Trash2 } from 'lucide-react'
import type { FramedWidgetConfiguration } from '@shared/configuration-access'
import { COLOR_RAMP_TARGET_VALUES, type ColorStop, MAXIMUM_COLOR_STOPS } from '@shared/configuration-schema'
import { authored } from '@/components/form/authored'
import { InfoHint } from '@/components/form/InfoHint'
import { t } from '@shared/ui-text'
import { PropertyRow } from '@/components/form/PropertyRow'
import { ColorSwatchInput, Hint, NumberInput, SelectField } from '@/components/form/fields'

export function ColorRampEditor({ widget, update, unit }: {
  widget: FramedWidgetConfiguration
  update: (mutation: (next: FramedWidgetConfiguration) => void) => void
  unit?: string
}): React.JSX.Element {
  const stops = widget.color_ramp?.stops ?? []
  const changeStops = (mutation: (list: ColorStop[]) => ColorStop[]): void => update((next) => {
    const list = mutation([...(next.color_ramp?.stops ?? [])])
    if (list.length === 0) {
      delete next.color_ramp
      return
    }
    next.color_ramp = { ...next.color_ramp, stops: list }
  })
  return (
    <div className="space-y-2 rounded-md border p-2">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1 font-medium">
          {t('modules.effectPayload.colourRamp')}<InfoHint text={t('inspector.hints.conditions.ramp')} label={t('modules.effectPayload.colourRamp')} />
        </span>
        {stops.length > 0 ? (
          <button
            type="button"
            aria-label={t('inspector.conditionsEditor.removeTheColourRamp')}
            title={t('inspector.conditionsEditor.removeTheColourRamp')}
            className="rounded-md border p-1 text-muted-foreground hover:text-foreground"
            onClick={() => update((next) => { delete next.color_ramp })}
          >
            <Trash2 aria-hidden className="size-3" />
          </button>
        ) : null}
      </div>
      {stops.length > 0 ? (
        <>
          <SelectField
            label={t('modules.effectEditor.paints')}
            hint={t('inspector.hints.conditions.rampTarget')}
            value={widget.color_ramp?.target ?? 'content'}
            options={COLOR_RAMP_TARGET_VALUES}
            modified={authored(widget.color_ramp?.target, 'content')}
            onReset={() => update((next) => { if (next.color_ramp) delete next.color_ramp.target })}
            onChange={(value) => update((next) => {
            next.color_ramp = { ...next.color_ramp, target: value }
          })}
          />
          {stops.map((stop, index) => (
            <PropertyRow
              key={index}
              label={t('inspector.conditionsEditor.stopNumber', { number: index + 1 })}
              modified={authored(stop.at, 0) || authored(stop.color, '#E8E8E8')}
              onReset={() => changeStops((list) => {
                const reset = { ...list[index] }
                delete reset.at
                delete reset.color
                list[index] = reset
                return list
              })}
            >
              <div className="flex items-center gap-1">
                <NumberInput
                  title={unit ? t('inspector.conditionsEditor.atInUnit', { unit: unit }) : t('inspector.conditionsEditor.at')}
                  value={stop.at ?? 0}
                  step="any"
                  onChange={(value) => changeStops((list) => {
                  list[index] = { ...list[index], at: value }
                  return list
                })}
                />
                <ColorSwatchInput
                  label={t('inspector.conditionsEditor.stopNumberColour', { number: index + 1 })}
                  value={stop.color ?? '#E8E8E8'}
                  onChange={(color) => changeStops((list) => {
                  list[index] = { ...list[index], color }
                  return list
                })}
                />
                <button
                  type="button"
                  aria-label={t('inspector.conditionsEditor.removeStopNumber', { number: index + 1 })}
                  title={t('inspector.conditionsEditor.removeThisStop')}
                  className="flex-none rounded-md border p-1.5 text-muted-foreground hover:text-foreground"
                  onClick={() => changeStops((list) => list.filter((_, position) => position !== index))}
                >
                  <Trash2 aria-hidden className="size-3" />
                </button>
              </div>
            </PropertyRow>
          ))}
          {stops.length < MAXIMUM_COLOR_STOPS ? (
            <button
              type="button"
              className="flex h-7 w-full items-center justify-center gap-1 rounded-md border text-foreground hover:bg-muted"
              onClick={() => changeStops((list) => {
              const previous = list[list.length - 1]
              return [...list, { at: (previous?.at ?? 0) + 1, color: previous?.color ?? '#E8E8E8' }]
            })}
            >
              <Plus aria-hidden className="size-3" />
              {t('inspector.conditionsEditor.addStop')}</button>
          ) : null}
          {stops.length < 2 ? <Hint>{t('inspector.conditionsEditor.aRampNeedsAtLeast')}</Hint> : null}
        </>
      ) : (
        <button
          type="button"
          className="flex h-7 w-full items-center justify-center gap-1 rounded-md border text-foreground hover:bg-muted"
          onClick={() => changeStops(() => [
          { at: 0, color: '#00C853' },
          { at: 1, color: '#D50000' }
        ])}
        >
          <Plus aria-hidden className="size-3" />
          {t('inspector.conditionsEditor.addAColourRamp')}</button>
      )}
    </div>
  )
}
