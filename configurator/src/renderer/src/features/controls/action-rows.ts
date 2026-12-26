import type { ControlAction } from '@shared/configuration-schema'
import { arrayOf, screensOf } from '@shared/configuration-access'
import { SCREEN_ACTIONS, SLOT_ACTIONS, actionsFor } from '@shared/control-actions'
import type { DeviceConfiguration } from '@shared/device'
import { t } from '@shared/ui-text'
import { controlsOf, screenIdsOf } from '@/features/configuration/dashboard-editor'
import { keyOf, targetOf, type ActionTarget } from './action-targets'
import { blocksOf, type Block } from './blocks'
import { boardHasDisplay } from './inputs-document'

type GroupKey = 'screens' | 'blocks' | 'brightness' | 'leds' | 'popups' | 'gone'

export interface ActionRow extends ActionTarget {
  key: string
  title: string
  hint?: string
  shown: boolean
  block?: Block
  broken?: boolean
  heldOnly?: boolean
}

export interface ActionGroup {
  key: GroupKey
  rows: ActionRow[]
}

const GROUP_ORDER: readonly GroupKey[] = ['screens', 'blocks', 'brightness', 'leds', 'popups', 'gone']

const DISPLAY_GUIDE: readonly ControlAction[] = [
  'next_screen',
  'previous_screen',
  'display_brighter',
  'display_dimmer'
]
const LED_GUIDE: readonly ControlAction[] = ['leds_brighter', 'leds_dimmer', 'leds_toggle']

export function guideTargetsOf(draft: DeviceConfiguration | undefined): ActionTarget[] {
  const allowed = new Set(actionsFor(boardHasDisplay(draft)))
  const actions = boardHasDisplay(draft) ? DISPLAY_GUIDE : LED_GUIDE
  return actions.filter((action) => allowed.has(action)).map((action) => ({ action }))
}

export function actionTitle(action: ControlAction): string {
  return t(`controls.actions.${action}`)
}

function loopScreens(draft: DeviceConfiguration): string[] {
  return screensOf(draft).flatMap((screen) =>
    screen.id && screen.in_loop !== false ? [screen.id] : []
  )
}

function screenHint(draft: DeviceConfiguration, reversed: boolean): string {
  const ids = loopScreens(draft)
  if (ids.length < 2) return t('controls.rows.oneScreen')
  return (reversed ? [...ids].reverse() : ids).join(' → ')
}

function blockHint(block: Block): string {
  const captions = block.pages.flatMap((page) => (page.inLoop && page.caption ? [page.caption] : []))
  return captions.length === block.loop
    ? captions.join(' · ')
    : t('controls.rows.turnsPages', { count: block.loop })
}

export function holdsOnly(target: ActionTarget, block: Block | undefined): boolean {
  return target.action === 'show_page' && block?.pages[(target.page ?? 1) - 1]?.inLoop === false
}

function pageTitle(block: Block, number: number): string {
  const caption = block.pages[number - 1]?.caption
  return caption
    ? t('controls.rows.blockNamedPage', { block: block.name, page: caption })
    : t('controls.rows.blockPage', { block: block.name, page: number })
}

function titleOf(target: ActionTarget, block: Block | undefined): string {
  const { action } = target
  if (action === 'show_screen') return t('controls.rows.screen', { screen: target.screen ?? '' })
  if (!block) return actionTitle(action)
  if (action === 'next_page') return block.name
  if (action === 'previous_page') return t('controls.rows.blockBack', { block: block.name })
  if (action === 'show_page') return pageTitle(block, target.page ?? 1)
  if (action === 'dismiss_page') return t('controls.rows.hideBlock', { block: block.name })
  return actionTitle(action)
}

function groupOf(action: ControlAction): GroupKey {
  if (SCREEN_ACTIONS.has(action) || action.endsWith('_screen')) return 'screens'
  if (action === 'dismiss_page') return 'popups'
  if (SLOT_ACTIONS.has(action)) return 'blocks'
  if (action.startsWith('display_')) return 'brightness'
  return 'leds'
}

class Rows {
  readonly groups = new Map<GroupKey, ActionRow[]>(GROUP_ORDER.map((key) => [key, []]))
  readonly keys = new Set<string>()

  add(group: GroupKey, target: ActionTarget, row: Omit<ActionRow, keyof ActionTarget | 'key'>): void {
    const key = keyOf(target)
    if (this.keys.has(key)) return
    this.keys.add(key)
    this.groups.get(group)?.push({ ...target, key, ...row })
  }
}

function addGeneral(
  rows: Rows,
  allowed: ReadonlySet<ControlAction>,
  draft: DeviceConfiguration
): void {
  const ledsShown = arrayOf(draft.hardware).length > 0 || !boardHasDisplay(draft)
  const first = screenIdsOf(draft)[0]
  const profiles = arrayOf(draft.led_profiles?.profiles).map(({ name = '' }) => name)
  const general: [GroupKey, ControlAction, boolean, string | undefined][] = [
    ['screens', 'next_screen', true, screenHint(draft, false)],
    ['screens', 'previous_screen', true, screenHint(draft, true)],
    ['screens', 'home_screen', false, controlsOf(draft).home_screen ?? first],
    ['brightness', 'display_brighter', true, undefined],
    ['brightness', 'display_dimmer', true, undefined],
    ['leds', 'leds_brighter', ledsShown, undefined],
    ['leds', 'leds_dimmer', ledsShown, undefined],
    ['leds', 'leds_toggle', ledsShown, undefined],
    ['leds', 'next_led_profile', true, profiles.join(' → ')]
  ]
  for (const [group, action, shown, hint] of general) {
    if (!allowed.has(action) || (action === 'next_led_profile' && profiles.length < 2)) continue
    rows.add(group, { action }, { title: actionTitle(action), shown, ...(hint ? { hint } : {}) })
  }
}

function addScreens(rows: Rows, allowed: ReadonlySet<ControlAction>, draft: DeviceConfiguration): void {
  if (!allowed.has('show_screen')) return
  for (const screen of screenIdsOf(draft)) {
    rows.add(
      'screens',
      { action: 'show_screen', screen },
      { title: t('controls.rows.screen', { screen }), shown: false }
    )
  }
}

function addBlocks(rows: Rows, allowed: ReadonlySet<ControlAction>, blocks: readonly Block[]): void {
  for (const block of blocks) {
    const slot = block.id
    if (block.loop >= 2 && allowed.has('next_page')) {
      rows.add('blocks', { action: 'next_page', slot }, {
        title: block.name,
        hint: blockHint(block),
        shown: true,
        block
      })
      const others: ActionTarget[] = [
        { action: 'previous_page', slot },
        ...block.pages.map((page) => ({ action: 'show_page' as const, slot, page: page.number }))
      ]
      for (const target of others) {
        rows.add('blocks', target, {
          title: titleOf(target, block),
          shown: false,
          block,
          ...(holdsOnly(target, block) ? { heldOnly: true } : {})
        })
      }
    }
    if (block.raised && allowed.has('dismiss_page')) {
      const target = { action: 'dismiss_page' as const, slot }
      rows.add('popups', target, { title: titleOf(target, block), shown: false, block })
    }
  }
}

function addStray(
  rows: Rows,
  draft: DeviceConfiguration,
  allowed: ReadonlySet<ControlAction>,
  blocks: readonly Block[]
): void {
  const screens = new Set(screenIdsOf(draft))
  for (const binding of arrayOf(controlsOf(draft).bindings)) {
    const target = targetOf(binding)
    if (rows.keys.has(keyOf(target))) continue
    const block = blocks.find((candidate) => candidate.id === target.slot)
    const present =
      allowed.has(target.action) &&
      (target.screen === undefined || screens.has(target.screen)) &&
      (target.slot === undefined || block !== undefined) &&
      (target.page === undefined || (block !== undefined && target.page <= block.pages.length))
    if (!present) {
      const id = target.screen ?? target.slot ?? ''
      const title = id ? `${actionTitle(target.action)}: ${id}` : actionTitle(target.action)
      rows.add('gone', target, { title, hint: t('controls.rows.gone'), shown: true, broken: true })
      continue
    }
    rows.add(groupOf(target.action), target, {
      title: titleOf(target, block),
      shown: true,
      ...(block ? { block } : {}),
      ...(block && block.loop < 2 ? { hint: t('controls.rows.onePage') } : {})
    })
  }
}

export function groupsOf(draft: DeviceConfiguration | undefined): ActionGroup[] {
  if (!draft) return []
  const allowed = new Set(actionsFor(boardHasDisplay(draft)))
  const blocks = blocksOf(draft)
  const rows = new Rows()
  addGeneral(rows, allowed, draft)
  addScreens(rows, allowed, draft)
  addBlocks(rows, allowed, blocks)
  addStray(rows, draft, allowed, blocks)
  const bound = new Set(arrayOf(controlsOf(draft).bindings).map((binding) => keyOf(targetOf(binding))))
  return GROUP_ORDER.flatMap((key) => {
    const list = (rows.groups.get(key) ?? []).map((row) =>
      bound.has(row.key) && !row.shown ? { ...row, shown: true } : row
    )
    return list.length > 0 ? [{ key, rows: list }] : []
  })
}

export function rowTitles(draft: DeviceConfiguration | undefined): Map<string, string> {
  return new Map(groupsOf(draft).flatMap((group) => group.rows.map((row) => [row.key, row.title])))
}

export function describeBindings(
  draft: DeviceConfiguration | undefined
): { button: number; text: string }[] {
  const titles = rowTitles(draft)
  return arrayOf(controlsOf(draft).bindings).map((binding) => ({
    button: binding.button ?? 1,
    text: titles.get(keyOf(targetOf(binding))) ?? actionTitle(binding.action ?? 'next_screen')
  }))
}
