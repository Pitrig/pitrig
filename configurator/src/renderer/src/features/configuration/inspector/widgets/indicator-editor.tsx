import { ConditionsEditor } from '../ConditionsEditor'
import { BAR_ORIENTATION_VALUES, INDICATOR_SHAPE_VALUES, type IndicatorWidgetConfiguration, MAXIMUM_INDICATOR_SEGMENTS, WIDGET_DEFAULTS } from '@shared/configuration-schema'
import { fieldBounds } from '@shared/validate/ranges'
import { type WidgetSelection, mutateSelectedWidget } from '../../dashboard-editor'
import { authored } from '@/components/form/authored'
import { Advanced, Group } from '@/components/form/Group'
import { t } from '@shared/ui-text'
import { GROUP_ICONS } from '../icons'
import { PropertyRow } from '@/components/form/PropertyRow'
import { CheckboxField, ColorSwatchInput, Hint, NumberInput, OptionalColorField, SelectField } from '@/components/form/fields'
import { RingFields } from './ring-editor'
import { ringSummary } from './ring-geometry'
import { SourceRangeSection } from '../section-editors'
import { BoxEditor, TitleEditor } from '../styling-editors'
import { AddButton, RemoveButton } from '@/components/form/edit-buttons'

export function IndicatorEditor({ selection, widget }: { selection: WidgetSelection; widget: IndicatorWidgetConfiguration }): React.JSX.Element {
  const update = (mutation: (next: IndicatorWidgetConfiguration) => void): void => mutateSelectedWidget(selection, (next) => mutation(next as IndicatorWidgetConfiguration))
  const segments = widget.segments ?? []
  const arcShape = (widget.shape ?? 'strip') === 'arc'
  return (
    <>
      <SourceRangeSection widget={widget} update={update} />
      <Group
        id="Strip"
        title={t('inspector.indicatorEditor.strip')}
        icon={GROUP_ICONS.strip}
        // eslint-disable-next-line no-restricted-syntax
        summary={arcShape ? t('inspector.indicatorEditor.arcWidget', { widget: ringSummary(widget) }) : (widget.orientation ?? 'horizontal')}
      >
        <SelectField
          label={t('inspector.indicatorEditor.shape')}
          hint={t('inspector.hints.strip.shape')}
          value={widget.shape ?? 'strip'}
          options={INDICATOR_SHAPE_VALUES}
          modified={authored(widget.shape, 'strip')}
          onReset={() => update((next) => { delete next.shape })}
          onChange={(value) => update((next) => { next.shape = value })}
        />
        {arcShape ? (
          <RingFields widget={widget} owner="indicator" update={update} />
        ) : (
          <SelectField
            label={t('inspector.gaugeEditors.orientation')}
            value={widget.orientation ?? 'horizontal'}
            options={BAR_ORIENTATION_VALUES}
            modified={authored(widget.orientation, 'horizontal')}
            onReset={() => update((next) => { delete next.orientation })}
            onChange={(value) => update((next) => { next.orientation = value })}
          />
        )}
        <PropertyRow
          label={t('modules.outputEditor.lamps')}
          hint={t('inspector.hints.strip.gap')}
          modified={authored(widget.segment_gap_px, 4) || authored(widget.segment_radius_px, 0)}
          onReset={() => update((next) => {
            delete next.segment_gap_px
            delete next.segment_radius_px
          })}
        >
          <div className="grid grid-cols-2 gap-1">
            <NumberInput
              title={t('inspector.indicatorEditor.gapBetweenLampsInPixels')}
              value={widget.segment_gap_px ?? WIDGET_DEFAULTS.indicator.segment_gap_px}
              min={0}
              onChange={(value) => update((next) => { next.segment_gap_px = value })}
            />
            <NumberInput
              title={arcShape ? t('inspector.indicatorEditor.nonZeroRoundsTheLamp') : t('inspector.indicatorEditor.lampCornerRadiusInPixels')}
              value={widget.segment_radius_px ?? 0}
              min={0}
              onChange={(value) => update((next) => { next.segment_radius_px = value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-1 pt-0.5 text-[10px] text-muted-foreground"><span>{t('inspector.indicatorEditor.gap')}</span><span>{t('inspector.indicatorEditor.radius')}</span></div>
        </PropertyRow>
        <OptionalColorField
          label={t('inspector.indicatorEditor.unlit')}
          hint={t('inspector.hints.strip.off')}
          value={widget.off_color}
          onChange={(value) => update((next) => { if (value === undefined) delete next.off_color; else next.off_color = value })}
        />
        <Advanced id="Strip" active={authored(widget.blink_threshold, 2) || authored(widget.blink_ms, 0) || authored(widget.inverted, false)}>
          <CheckboxField
            label={t('modules.panelArea.invert')}
            hint={t('inspector.hints.strip.inverted')}
            checked={widget.inverted ?? false}
            modified={authored(widget.inverted, false)}
            onReset={() => update((next) => { delete next.inverted })}
            onChange={(checked) => update((next) => { if (checked) next.inverted = true; else delete next.inverted })}
          />
          <PropertyRow
            label={t('modules.effectGate.blink')}
            hint={t('inspector.hints.strip.blink')}
            modified={authored(widget.blink_threshold, 2) || authored(widget.blink_ms, 0)}
            onReset={() => update((next) => {
              delete next.blink_threshold
              delete next.blink_ms
            })}
          >
            <div className="grid grid-cols-2 gap-1">
              <NumberInput
                title={t('inspector.indicatorEditor.blinkFromThisFractionOf')}
                value={widget.blink_threshold ?? WIDGET_DEFAULTS.indicator.blink_threshold}
                step="any"
                onChange={(value) => update((next) => { next.blink_threshold = value })}
              />
              <NumberInput
                title={t('inspector.indicatorEditor.blinkPeriodInMilliseconds')}
                value={widget.blink_ms ?? 0}
                {...fieldBounds('indicator', 'blink_ms')}
                onChange={(value) => update((next) => { next.blink_ms = value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-1 pt-0.5 text-[10px] text-muted-foreground"><span>{t('inspector.indicatorEditor.fromValue')}</span><span>{t('inspector.indicatorEditor.periodMs')}</span></div>
          </PropertyRow>
        </Advanced>
      </Group>
      <Group
        id="Segments"
        title={t('inspector.indicatorEditor.segments')}
        icon={GROUP_ICONS.segments}
        hint={t('inspector.hints.strip.segments')}
        summary={t('inspector.indicatorEditor.lengthLampS', { length: segments.length })}
      >
        {segments.map((segment, index) => (
          <PropertyRow
            key={index}
            label={t('inspector.indicatorEditor.lampNumber', { number: index + 1 })}
            modified={authored(segment.threshold, 0) || authored(segment.color, '#00C853')}
            onReset={() => update((next) => {
              const list = [...(next.segments ?? [])]
              const lamp = { ...list[index] }
              delete lamp.threshold
              delete lamp.color
              list[index] = lamp
              next.segments = list
            })}
          >
            <div className="flex items-center gap-1">
              <NumberInput
                title={t('inspector.indicatorEditor.lampNumberLightsAtThis', { number: index + 1 })}
                value={segment.threshold ?? 0}
                step="any"
                min={0}
                max={1}
                onChange={(value) => update((next) => {
                const list = [...(next.segments ?? [])]
                list[index] = { ...list[index], threshold: value }
                next.segments = list
              })}
              />
              <ColorSwatchInput
                label={t('inspector.indicatorEditor.lampNumberColour', { number: index + 1 })}
                value={segment.color ?? '#00C853'}
                onChange={(color) => update((next) => {
                const list = [...(next.segments ?? [])]
                list[index] = { ...list[index], color }
                next.segments = list
              })}
              />
              <RemoveButton label={t('inspector.indicatorEditor.removeLampNumber', { number: index + 1 })} onClick={() => update((next) => {
                next.segments = (next.segments ?? []).filter((_, position) => position !== index)
              })} />
            </div>
          </PropertyRow>
        ))}
        {segments.length < MAXIMUM_INDICATOR_SEGMENTS ? (
          <AddButton label={t('inspector.indicatorEditor.addLamp')} onClick={() => update((next) => {
            const list = next.segments ?? []
            const previous = list[list.length - 1]
            next.segments = [...list, { threshold: previous?.threshold ?? 0, color: previous?.color ?? '#00C853' }]
          })} />
        ) : <Hint>{t('inspector.indicatorEditor.aStripHoldsAtMost', { mAXIMUM_INDICATOR_SEGMENTS: MAXIMUM_INDICATOR_SEGMENTS })}</Hint>}
      </Group>
      <TitleEditor widget={widget} update={update} />
      <BoxEditor widget={widget} update={update} />
      <ConditionsEditor widget={widget} update={update} />
    </>
  )
}
