const BOARD = 'guition_esp32_4848s040'
const LAMPS = 6

export const INCOMPLETE_START = 'dashboard composition is incomplete'

function configurationOf(widgets) {
  return {
    board: BOARD,
    dashboard: { screens: [{ id: 'main', widgets }] }
  }
}

function indicator(id, width, height, properties = {}) {
  return {
    type: 'indicator',
    id,
    placement: { x: 0, y: 0, width, height },
    source: { binding: 'vehicle.speed' },
    segments: Array.from({ length: LAMPS }, (_, index) => ({ threshold: index / LAMPS })),
    ...properties
  }
}

function label(id, family) {
  return {
    type: 'text',
    id,
    placement: { x: 0, y: 100, width: 200, height: 60 },
    sources: [{ binding: 'vehicle.speed' }],
    value: { font: { family, size_px: 24 } }
  }
}

export function lampVariants() {
  const arc = { shape: 'arc', thickness_px: 10 }
  const variants = [
    ['a new indicator', true, 240, 20, {}],
    ['a new indicator turned vertical', false, 240, 20, { orientation: 'vertical' }],
    ['one pixel a lamp', true, 26, 20, {}],
    ['one pixel too narrow', false, 25, 20, {}],
    ['one pixel a lamp after border and padding', true, 40, 20, { border: { width_px: 3 }, padding: { left: 5, right: 3 } }],
    ['one pixel too narrow after border and padding', false, 39, 20, { border: { width_px: 3 }, padding: { left: 5, right: 3 } }],
    ['one pixel a lamp upwards', true, 20, 26, { orientation: 'vertical' }],
    ['an arc', true, 200, 200, arc],
    ['an arc with wide gaps', false, 200, 200, { ...arc, segment_gap_px: 60, sector_deg: 180 }],
    ['an arc of a few degrees', false, 200, 200, { ...arc, sector_deg: 6 }],
    ['a short arc without gaps', true, 200, 200, { ...arc, sector_deg: 6, segment_gap_px: 0 }],
    ['half a degree a lamp', true, 200, 200, { ...arc, sector_deg: 3, segment_gap_px: 0 }],
    ['less than half a degree a lamp', false, 200, 200, { ...arc, sector_deg: 2, segment_gap_px: 0 }],
    ['a short arc of a large radius', true, 200, 200, { ...arc, radius_px: 400, sector_deg: 11 }],
    ['a full ring rounded up past the circle', false, 200, 200, { ...arc, radius_px: 100, sector_deg: 360, segment_gap_px: 125 }]
  ]
  return variants.map(([name, fits, width, height, properties]) => ({
    name,
    fits,
    configuration: configurationOf([indicator('lamps', width, height, properties)])
  }))
}

export function failedStarts() {
  const held = configurationOf([indicator('lamps', 240, 20), label('value', 'roboto_bold')])
  const kept = configurationOf([indicator('lamps', 240, 20), indicator('more_lamps', 240, 20)])
  const misfit = indicator('misfit', 10, 20, { title: { text: 'LAMPS', font: { family: 'roboto_bold', size_px: 24 } } })
  return [
    {
      name: 'a face the board no longer holds',
      stored: configurationOf([indicator('lamps', 240, 20), label('value', 'roboto_mono')]),
      applied: held,
      fonts: [held]
    },
    {
      name: 'one widget type that could not be built',
      stored: configurationOf([...kept.dashboard.screens[0].widgets, misfit]),
      applied: kept,
      fonts: [held]
    }
  ]
}
