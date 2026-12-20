import { ConditionsEditor } from '../ConditionsEditor'
import {
  ARC_MARK_VALUES,
  type ArcWidgetConfiguration,
  BAR_ORIENTATION_VALUES,
  type BarWidgetConfiguration,
  type RgbColor
} from '@shared/configuration-schema'
import { type WidgetSelection, mutateSelectedWidget } from '../../dashboard-editor'
import { authored } from '@/components/form/authored'
import { Advanced, Group } from '@/components/form/Group'
import { t } from '@shared/ui-text'
import { GROUP_ICONS } from '../icons'
import { CheckboxField, ColorField, NumberField, OptionalColorField, SelectField } from '@/components/form/fields'
import { RingFields } from './ring-editor'
import { ringSummary } from './ring-geometry'
import { SourceRangeSection } from '../section-editors'
import { BoxEditor, TitleEditor } from '../styling-editors'

const DEFAULT_GRADIENT_MIDDLE: RgbColor = '#FFD400'
const DEFAULT_GRADIENT_END: RgbColor = '#D50000'

interface FillGradient {
  fill_grad_color?: RgbColor
  fill_grad_mid_color?: RgbColor
}

function FillGradientFields<W extends FillGradient>({
  widget,
  hint,
  update
}: {
  widget: W
  hint: string
  update: (mutation: (next: W) => void) => void
}): React.JSX.Element {
  const enabled = widget.fill_grad_color !== undefined
  const clear = (next: W): void => {
    delete next.fill_grad_color
    delete next.fill_grad_mid_color
  }
  return (
    <>
      <CheckboxField
        label={t('inspector.gaugeEditors.gradient')}
        hint={hint}
        checked={enabled}
        modified={enabled}
        onReset={() => update(clear)}
        onChange={(checked) => update((next) => { if (checked) { next.fill_grad_mid_color = DEFAULT_GRADIENT_MIDDLE; next.fill_grad_color = DEFAULT_GRADIENT_END } else clear(next) })}
      />
      {enabled ? (
        <>
          <OptionalColorField
            label={t('inspector.gaugeEditors.gradientMiddle')}
            hint={t('inspector.hints.fill.gradientMiddle')}
            value={widget.fill_grad_mid_color}
            onChange={(value) => update((next) => { if (value === undefined) delete next.fill_grad_mid_color; else next.fill_grad_mid_color = value })}
          />
          <ColorField
            label={t('inspector.gaugeEditors.gradientEnd')}
            value={widget.fill_grad_color ?? DEFAULT_GRADIENT_END}
            onChange={(value) => update((next) => { next.fill_grad_color = value })}
          />
        </>
      ) : null}
    </>
  )
}

export function ArcEditor({ selection, widget }: { selection: WidgetSelection; widget: ArcWidgetConfiguration }): React.JSX.Element {
  const update = (mutation: (next: ArcWidgetConfiguration) => void): void => mutateSelectedWidget(selection, (next) => mutation(next as ArcWidgetConfiguration))
  return (
    <>
      <SourceRangeSection widget={widget} update={update} />
      <Group id="Arc" title={t('inspector.gaugeEditors.arc')} icon={GROUP_ICONS.arc} summary={ringSummary(widget)}>
        <RingFields widget={widget} owner="arc" update={update} />
        <SelectField
          label={t('inspector.gaugeEditors.mark')}
          hint={t('inspector.hints.arc.mark')}
          value={widget.mark ?? 'ring'}
          options={ARC_MARK_VALUES}
          modified={authored(widget.mark, 'ring')}
          onReset={() => update((next) => { delete next.mark })}
          onChange={(value) => update((next) => { next.mark = value })}
        />
        <ColorField
          label={t('inspector.gaugeEditors.fill')}
          value={widget.fill_color ?? '#38BDF8'}
          modified={authored(widget.fill_color, '#38BDF8')}
          onReset={() => update((next) => { delete next.fill_color })}
          onChange={(value) => update((next) => { next.fill_color = value })}
        />
        {(widget.mark ?? 'ring') === 'ring' ? <FillGradientFields widget={widget} hint={t('inspector.hints.arc.gradient')} update={update} /> : null}
        <OptionalColorField
          label={t('inspector.gaugeEditors.track')}
          hint={t('inspector.hints.arc.track')}
          value={widget.track_color}
          onChange={(value) => update((next) => { if (value === undefined) delete next.track_color; else next.track_color = value })}
        />
        <Advanced id="Arc" active={authored(widget.inverted, false)}>
          <CheckboxField
            label={t('modules.panelArea.invert')}
            hint={t('inspector.hints.arc.inverted')}
            checked={widget.inverted ?? false}
            modified={authored(widget.inverted, false)}
            onReset={() => update((next) => { delete next.inverted })}
            onChange={(checked) => update((next) => { if (checked) next.inverted = true; else delete next.inverted })}
          />
        </Advanced>
      </Group>
      <TitleEditor widget={widget} update={update} />
      <BoxEditor widget={widget} update={update} />
      <ConditionsEditor widget={widget} update={update} />
    </>
  )
}

export function BarEditor({ selection, widget }: { selection: WidgetSelection; widget: BarWidgetConfiguration }): React.JSX.Element {
  const update = (mutation: (next: BarWidgetConfiguration) => void): void => mutateSelectedWidget(selection, (next) => mutation(next as BarWidgetConfiguration))
  return (
    <>
      <SourceRangeSection widget={widget} update={update}>
        <CheckboxField
          label={t('inspector.gaugeEditors.fromOrigin')}
          hint={t('inspector.hints.bar.origin')}
          checked={widget.origin !== undefined}
          modified={widget.origin !== undefined}
          onReset={() => update((next) => { delete next.origin })}
          onChange={(checked) => update((next) => { if (checked) next.origin = 0; else delete next.origin })}
        />
        {widget.origin !== undefined ? (
          <NumberField
            label={t('inspector.gaugeEditors.origin')}
            value={widget.origin}
            step="any"
            modified={authored(widget.origin, 0)}
            onReset={() => update((next) => { next.origin = 0 })}
            onChange={(value) => update((next) => { next.origin = value })}
          />
        ) : null}
      </SourceRangeSection>
      {/* eslint-disable-next-line no-restricted-syntax */}
      <Group id="Bar" title={t('inspector.gaugeEditors.bar')} icon={GROUP_ICONS.bar} summary={widget.orientation ?? 'horizontal'}>
        <SelectField
          label={t('inspector.gaugeEditors.orientation')}
          value={widget.orientation ?? 'horizontal'}
          options={BAR_ORIENTATION_VALUES}
          modified={authored(widget.orientation, 'horizontal')}
          onReset={() => update((next) => { delete next.orientation })}
          onChange={(value) => update((next) => { next.orientation = value })}
        />
        <ColorField
          label={t('inspector.gaugeEditors.fill')}
          hint={t('inspector.hints.bar.fill')}
          value={widget.fill_color ?? '#38BDF8'}
          modified={authored(widget.fill_color, '#38BDF8')}
          onReset={() => update((next) => { delete next.fill_color })}
          onChange={(value) => update((next) => { next.fill_color = value })}
        />
        <FillGradientFields widget={widget} hint={t('inspector.hints.bar.gradient')} update={update} />
        <Advanced id="Bar" active={authored(widget.inverted, false)}>
          <CheckboxField
            label={t('modules.panelArea.invert')}
            hint={t('inspector.hints.bar.inverted')}
            checked={widget.inverted ?? false}
            modified={authored(widget.inverted, false)}
            onReset={() => update((next) => { delete next.inverted })}
            onChange={(checked) => update((next) => { if (checked) next.inverted = true; else delete next.inverted })}
          />
        </Advanced>
      </Group>
      <TitleEditor widget={widget} update={update} />
      <BoxEditor widget={widget} update={update} />
      <ConditionsEditor widget={widget} update={update} />
    </>
  )
}

export { GraphEditor } from './graph-editor'
