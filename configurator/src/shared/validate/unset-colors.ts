import { isSetColor } from '../color-alpha'
import { allWidgetsOf } from '../configuration-access'
import type {
  ApplicationConfiguration,
  HardwareDeviceConfiguration,
  WidgetConfiguration
} from '../configuration-schema'
import { t } from '../ui-text'
import { labelOfDevice, labelOfEffect } from './hardware'
import type { ProblemSite } from './structure'
import { widgetLabel } from './values'

function lacksGradientEnd(widget: WidgetConfiguration): boolean {
  if (widget.type !== 'bar' && widget.type !== 'arc') return false
  return isSetColor(widget.fill_grad_mid_color) && !isSetColor(widget.fill_grad_color)
}

function findEmptyRuleError(
  device: HardwareDeviceConfiguration,
  deviceIndex: number
): string | undefined {
  for (const [order, effect] of (device.effects ?? []).entries()) {
    const empty = (effect.color_rules ?? []).findIndex(
      (rule) => !isSetColor(rule.color) && !isSetColor(rule.background_color) && !rule.blink_ms
    )
    if (empty < 0) continue
    const label = labelOfEffect(effect, order, labelOfDevice(device, deviceIndex))
    const owner = t('validation.ledValues.colourRuleOfLabel', { number: empty + 1, label })
    return t('validation.ledValues.ownerPaintsNothingGiveIt', { owner })
  }
  return undefined
}

export function findUnsetColorError(
  configuration: ApplicationConfiguration,
  site: ProblemSite
): string | undefined {
  const widget = allWidgetsOf(configuration).find(lacksGradientEnd)
  if (widget) {
    site.widgetId = widget.id
    return t('validation.widgetValues.labelSetsAMiddleGradient', { label: widgetLabel(widget) })
  }
  for (const [index, device] of (configuration.hardware ?? []).entries()) {
    const error = findEmptyRuleError(device, index)
    if (error) return error
  }
  return undefined
}
