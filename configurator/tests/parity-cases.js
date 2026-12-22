import { REFERENCE_KEYS, bySize, isObject } from './parity-mutations.js'

const MAXIMUM_NESTING_DEPTH = 4
const RENAMED = 'renamed'
const CONTAINERS = { screens: 'screen', shared_layers: 'shared layer', pages: 'slot page', shape: 'group' }

function screenWidgets(configuration) {
  return (configuration.dashboard?.screens ?? []).flatMap((screen) => screen.widgets ?? [])
}

function firstWidget(bases, test) {
  for (const base of [...bases].sort(bySize)) {
    const configuration = structuredClone(base.configuration)
    const widget = screenWidgets(configuration).find(test)
    if (widget) return { base, configuration, widget }
  }
  return undefined
}

function* widgetCases(bases, name, test, changes) {
  for (const [label, change] of changes) {
    const found = firstWidget(bases, test)
    if (!found) continue
    change(found.widget, found.configuration)
    const rule = `${name} ${label}`
    yield { name: `${found.base.name} ${rule}`, rule, board: found.configuration.board, configuration: found.configuration }
  }
}

const sized = (widget) => isObject(widget.placement) && widget.placement.width >= 8 && widget.placement.height >= 8

function padding(widget, axis, leftover) {
  const size = axis === 'horizontal' ? widget.placement.width : widget.placement.height
  const [first, second] = axis === 'horizontal' ? ['left', 'right'] : ['top', 'bottom']
  const half = Math.floor((size - leftover) / 2)
  delete widget.border
  widget.padding = { [first]: half, [second]: size - leftover - half }
}

function nested(widget, depth) {
  let inner = { ...widget, placement: { ...widget.placement, x: 0, y: 0 } }
  for (let level = depth; level > 0; level -= 1) {
    const placement = level === 1 ? widget.placement : { ...widget.placement, x: 0, y: 0 }
    inner = { type: 'shape', id: `g${level}`, placement, widgets: [inner] }
  }
  return inner
}

function replaced(configuration, widget, next) {
  for (const screen of configuration.dashboard.screens) {
    const index = (screen.widgets ?? []).indexOf(widget)
    if (index >= 0) screen.widgets[index] = next
  }
}

function* transportCases(bases, profiles) {
  const boards = new Set()
  for (const base of [...bases].sort(bySize)) {
    const board = base.configuration.board
    if (boards.has(board) || !profiles[board].transports.uart) continue
    boards.add(board)
    const pins = [
      ['UART pins swapped', { tx_pin: 44, rx_pin: 43 }],
      ['UART on one pin', { tx_pin: 43, rx_pin: 43 }],
      ['UART port two', { port: 2 }],
      ['UART port three', { port: 3 }]
    ]
    for (const [label, uart] of pins) {
      const configuration = structuredClone(base.configuration)
      const transport = configuration.telemetry_transport ?? {}
      configuration.telemetry_transport = { ...transport, id: 'uart', uart: { ...transport.uart, ...uart } }
      yield { name: `${base.name} ${label}`, rule: label, board, configuration }
    }
  }
}

const at = (configuration, path) => path.reduce((value, step) => value[step], configuration)

function* holders(value, kind, path) {
  if (Array.isArray(value)) {
    for (const [index, item] of value.entries()) yield* holders(item, kind, [...path, index])
    return
  }
  if (!isObject(value)) return
  if (typeof value.id === 'string' && value.id !== '') yield { id: value.id, kind: value.type ?? kind, path }
  if (Array.isArray(value.widgets)) yield { widgets: [...path, 'widgets'], kind: CONTAINERS[value.type ?? kind] }
  for (const [key, inner] of Object.entries(value)) yield* holders(inner, key, [...path, key])
}

function* references(value) {
  if (Array.isArray(value)) for (const item of value) yield* references(item)
  if (!isObject(value)) return
  for (const [key, inner] of Object.entries(value)) {
    if (REFERENCE_KEYS.has(key) && typeof inner === 'string') yield [key, inner]
    else yield* references(inner)
  }
}

function* referenceCases(bases) {
  const seen = new Set()
  for (const base of bases.filter((base) => !base.part).sort(bySize)) {
    const named = [...references(base.configuration)]
    for (const holder of holders(base.configuration, '', [])) {
      for (const [key] of named.filter(([, id]) => id === holder.id)) {
        const rule = `renamed ${holder.kind} that ${key} names`
        if (seen.has(rule)) continue
        seen.add(rule)
        const configuration = structuredClone(base.configuration)
        at(configuration, holder.path).id = RENAMED
        yield { name: `${base.name} ${holder.path.join('.')} ${rule}`, rule, board: configuration.board, configuration }
      }
    }
  }
}

function* duplicateCases(bases) {
  const seen = new Set()
  for (const base of bases.filter((base) => !base.part).sort(bySize)) {
    const lists = [...holders(base.configuration, '', [])].filter((holder) => holder.widgets && holder.kind)
    const named = lists.filter((list) => at(base.configuration, list.widgets).some((widget) => widget?.id))
    for (const [index, first] of named.entries()) {
      for (const second of named.slice(index + 1)) {
        const rule = `one widget id on a ${first.kind} and on a ${second.kind}`
        if (seen.has(rule)) continue
        seen.add(rule)
        const configuration = structuredClone(base.configuration)
        const id = at(configuration, first.widgets).find((widget) => widget?.id).id
        at(configuration, second.widgets)[0].id = id
        yield { name: `${base.name} ${second.widgets.join('.')} ${rule}`, rule, board: configuration.board, configuration }
      }
    }
  }
}

function* lampRuleCases(bases, color) {
  for (const base of [...bases].sort(bySize)) {
    const configuration = structuredClone(base.configuration)
    const effect = (configuration.hardware ?? []).flatMap((device) => device.effects ?? [])[0]
    if (!effect) continue
    effect.condition_source ??= { binding: 'engine.rpm' }
    effect.color_rules = [{ op: 'above', value: 1, color }]
    const rule = 'lamp colour rule that sets no colour'
    yield { name: `${base.name} ${rule}`, rule, board: configuration.board, configuration }
    return
  }
}

export function* handCases(bases, profiles) {
  const leftovers = [
    ['no interior across', (widget) => padding(widget, 'horizontal', 0)],
    ['one pixel across', (widget) => padding(widget, 'horizontal', 1)],
    ['no interior down', (widget) => padding(widget, 'vertical', 0)],
    ['one pixel down', (widget) => padding(widget, 'vertical', 1)]
  ]
  yield* widgetCases(bases, 'padding with', (widget) => widget.type === 'text' && sized(widget), leftovers)
  const depths = [MAXIMUM_NESTING_DEPTH - 1, MAXIMUM_NESTING_DEPTH, MAXIMUM_NESTING_DEPTH + 1].map((depth) => [
    `${depth} groups around`,
    (widget, configuration) => replaced(configuration, widget, nested(widget, depth))
  ])
  yield* widgetCases(bases, 'text inside', (widget) => widget.type === 'text' && sized(widget), depths)
  const lapTimer = [['on the speed', (widget) => (widget.sources = [{ binding: 'vehicle.speed', modifiers: [{ type: 'lap_timer' }] }])]]
  yield* widgetCases(bases, 'lap timer', (widget) => widget.type === 'text' && Array.isArray(widget.sources), lapTimer)
  const plot = [
    ['as wide as the graph', (widget) => (widget.line_width_px = widget.placement.width)],
    ['half as wide as the graph', (widget) => (widget.line_width_px = Math.floor(widget.placement.width / 2))]
  ]
  yield* widgetCases(bases, 'graph line', (widget) => widget.type === 'graph' && sized(widget), plot)
  const unset = '#00FFFFFF'
  const gradient = [
    ['an unset end', (widget) => Object.assign(widget, { fill_grad_mid_color: '#FF0000', fill_grad_color: unset })],
    ['an unset middle and no end', (widget) => {
      widget.fill_grad_mid_color = unset
      delete widget.fill_grad_color
    }]
  ]
  yield* widgetCases(bases, 'bar gradient with', (widget) => widget.type === 'bar' && sized(widget), gradient)
  yield* widgetCases(bases, 'arc gradient with', (widget) => widget.type === 'arc' && sized(widget), gradient)
  yield* lampRuleCases(bases, unset)
  yield* transportCases(bases, profiles)
  yield* referenceCases(bases)
  yield* duplicateCases(bases)
}
