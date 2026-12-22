import type { FramedWidgetConfiguration } from '@shared/configuration-access'
import { FILL_CORNERS_VALUES, GRADIENT_DIRECTION_VALUES } from '@shared/configuration-schema'
import { authored } from '@/components/form/authored'
import { Advanced, Group } from '@/components/form/Group'
import { t } from '@shared/ui-text'
import { GROUP_ICONS } from './icons'
import { PropertyRow } from '@/components/form/PropertyRow'
import { ColorField, NumberField, NumberInput, OptionalColorField, SelectField } from '@/components/form/fields'
import { fieldBounds } from '@shared/validate/ranges'

export function BoxEditor({ widget, update }: {
  widget: FramedWidgetConfiguration
  update: (mutation: (next: FramedWidgetConfiguration) => void) => void
}): React.JSX.Element {
  const borderWidth = widget.border?.width_px ?? 0
  const detailed =
    widget.padding !== undefined ||
    authored(widget.background_inset_px, 0) ||
    widget.background_grad_color !== undefined
  const summary = [
    widget.background_color ? t('inspector.stylingEditors.filled') : t('inspector.stylingEditors.noFill'),
    borderWidth > 0 ? t('inspector.stylingEditors.widthPxBorder', { width: borderWidth }) : undefined
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <Group
      id="Box"
      title={t('inspector.stylingEditors.box')}
      icon={GROUP_ICONS.box}
      summary={summary}
      defaultOpen={Boolean(widget.background_color) || borderWidth > 0 || detailed}
    >
      <OptionalColorField
        label={t('modules.effectColors.background')}
        hint={t('inspector.hints.box.background')}
        value={widget.background_color}
        unsetIsClear
        onChange={(value) => update((next) => {
        if (value) {
          next.background_color = value
          return
        }
        delete next.background_color
        delete next.background_grad_color
        delete next.background_grad_dir
      })}
      />
      <PropertyRow
        label={t('inspector.conditionsEditor.border')}
        hint={t('inspector.stylingEditors.borderRadius', { border: t('inspector.hints.box.border'), radius: t('inspector.hints.box.radius') })}
        modified={authored(widget.border?.width_px, 0) || authored(widget.border?.radius_px, 0)}
        onReset={() => update((next) => {
          if (!next.border) return
          delete next.border.width_px
          delete next.border.radius_px
        })}
      >
        <div className="grid grid-cols-2 gap-1">
          <NumberInput
            title={t('inspector.stylingEditors.borderWidth')}
            value={borderWidth}
            {...fieldBounds(widget.type, 'border.width_px')}
            onChange={(value) => update((next) => { next.border = { ...next.border, width_px: value } })}
          />
          <NumberInput
            title={t('inspector.stylingEditors.cornerRadius')}
            value={widget.border?.radius_px ?? 0}
            {...fieldBounds(widget.type, 'border.radius_px')}
            onChange={(value) => update((next) => { next.border = { ...next.border, radius_px: value } })}
          />
        </div>
        <div className="grid grid-cols-2 gap-1 pt-0.5 text-[10px] text-muted-foreground"><span>{t('images.stagedImageCard.width')}</span><span>{t('inspector.indicatorEditor.radius')}</span></div>
      </PropertyRow>
      {(widget.border?.radius_px ?? 0) > 0 ? (
        <SelectField
          label={t('inspector.stylingEditors.fillCorners')}
          hint={t('inspector.hints.box.fillCorners')}
          value={widget.fill_corners ?? 'rounded'}
          options={FILL_CORNERS_VALUES}
          modified={authored(widget.fill_corners, 'rounded')}
          onReset={() => update((next) => { delete next.fill_corners })}
          onChange={(value) => update((next) => { if (value === 'rounded') delete next.fill_corners; else next.fill_corners = value })}
        />
      ) : null}
      <ColorField
        label={t('inspector.stylingEditors.borderColor')}
        value={widget.border?.color ?? '#AEAEAE'}
        modified={authored(widget.border?.color, '#AEAEAE')}
        onReset={() => update((next) => { if (next.border) delete next.border.color })}
        onChange={(value) => update((next) => { next.border = { ...next.border, color: value } })}
      />
      <Advanced id="Box" active={detailed}>
        <PropertyRow
          label={t('inspector.stylingEditors.paddingX')}
          hint={t('inspector.hints.box.padding')}
          modified={authored(widget.padding?.left, 0) || authored(widget.padding?.right, 0)}
          onReset={() => update((next) => {
            if (!next.padding) return
            delete next.padding.left
            delete next.padding.right
          })}
        >
          <div className="grid grid-cols-2 gap-1">
            <NumberInput
              title={t('inspector.stylingEditors.paddingLeft')}
              value={widget.padding?.left ?? 0}
              min={0}
              onChange={(value) => update((next) => { next.padding = { ...next.padding, left: value } })}
            />
            <NumberInput
              title={t('inspector.stylingEditors.paddingRight')}
              value={widget.padding?.right ?? 0}
              min={0}
              onChange={(value) => update((next) => { next.padding = { ...next.padding, right: value } })}
            />
          </div>
          <div className="grid grid-cols-2 gap-1 pt-0.5 text-[10px] text-muted-foreground"><span>{t('inspector.stylingEditors.left')}</span><span>{t('inspector.stylingEditors.right')}</span></div>
        </PropertyRow>
        <PropertyRow
          label={t('inspector.stylingEditors.paddingY')}
          modified={authored(widget.padding?.top, 0) || authored(widget.padding?.bottom, 0)}
          onReset={() => update((next) => {
            if (!next.padding) return
            delete next.padding.top
            delete next.padding.bottom
          })}
        >
          <div className="grid grid-cols-2 gap-1">
            <NumberInput
              title={t('inspector.stylingEditors.paddingTop')}
              value={widget.padding?.top ?? 0}
              min={0}
              onChange={(value) => update((next) => { next.padding = { ...next.padding, top: value } })}
            />
            <NumberInput
              title={t('inspector.stylingEditors.paddingBottom')}
              value={widget.padding?.bottom ?? 0}
              min={0}
              onChange={(value) => update((next) => { next.padding = { ...next.padding, bottom: value } })}
            />
          </div>
          <div className="grid grid-cols-2 gap-1 pt-0.5 text-[10px] text-muted-foreground"><span>{t('inspector.stylingEditors.top')}</span><span>{t('inspector.stylingEditors.bottom')}</span></div>
        </PropertyRow>
        <NumberField
          label={t('inspector.stylingEditors.inset')}
          hint={t('inspector.hints.box.inset')}
          suffix="px"
          value={widget.background_inset_px ?? 0}
          min={0}
          modified={authored(widget.background_inset_px, 0)}
          onReset={() => update((next) => { delete next.background_inset_px })}
          onChange={(value) => update((next) => {
          const inset = Math.max(0, Math.round(value))
          if (inset === 0) delete next.background_inset_px
          else next.background_inset_px = inset
        })}
        />
        {widget.background_color ? (
          <>
            <OptionalColorField
              label={t('inspector.gaugeEditors.gradientTo')}
              hint={t('inspector.hints.box.gradient')}
              value={widget.background_grad_color}
              onChange={(value) =>
                update((next) => {
                  if (value) next.background_grad_color = value
                  else {
                    delete next.background_grad_color
                    delete next.background_grad_dir
                  }
                })
              }
            />
            {widget.background_grad_color ? (
              <SelectField
                label={t('inspector.stylingEditors.axis')}
                hint={t('inspector.hints.box.axis')}
                value={widget.background_grad_dir ?? 'vertical'}
                options={GRADIENT_DIRECTION_VALUES}
                modified={authored(widget.background_grad_dir, 'vertical')}
                onReset={() => update((next) => { delete next.background_grad_dir })}
                onChange={(value) =>
                  update((next) => {
                    next.background_grad_dir = value
                  })
                }
              />
            ) : null}
          </>
        ) : null}
      </Advanced>
    </Group>
  )
}
