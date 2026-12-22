import { type LayoutTransferNote, type LayoutTransferResult } from '@shared/layout-transfer'
import { formatList, t } from '@shared/ui-text'

const NAMES_SHOWN = 4

type NoteLine = readonly [
  LayoutTransferNote['kind'],
  (notes: readonly LayoutTransferNote[], to: LayoutTransferResult['to']) => string
]

const NOTE_LINES: readonly NoteLine[] = [
  [
    'image_resize_required',
    (notes) =>
      t('dashboard.transfer.imagesResized', {
        count: notes.length,
        list: list(
          notes.map((note) =>
            t('dashboard.transfer.imageEntry', {
              image: note.imageId ?? t('dashboard.transfer.unnamedImage'),
              width: note.size?.width ?? 0,
              height: note.size?.height ?? 0
            })
          )
        )
      })
  ],
  [
    'field_clamped',
    (notes) =>
      t('dashboard.transfer.propertiesClamped', {
        count: notes.length,
        list: list(
          notes.map((note) =>
            t('dashboard.transfer.clampedEntry', {
              field: note.field ?? '',
              label: label(note),
              from: note.from ?? '',
              to: note.to ?? ''
            })
          )
        )
      })
  ],
  [
    'arc_thickness_reduced',
    (notes) =>
      t('dashboard.transfer.arcsThinned', {
        count: notes.length,
        list: list(
          notes.map((note) =>
            t('dashboard.transfer.arcEntry', {
              label: label(note),
              from: note.from ?? '',
              to: note.to ?? ''
            })
          )
        )
      })
  ],
  [
    'lamps_do_not_fit',
    (notes) => t('dashboard.transfer.lampsDoNotFit', { list: list(notes.map(label)) })
  ],
  ['dashboard_dropped', () => t('dashboard.transfer.dashboardDropped')],
  [
    'led_pin_moved',
    (notes) =>
      t('dashboard.transfer.pinsMoved', {
        count: notes.length,
        list: list(
          notes.map((note) =>
            t('dashboard.transfer.movedEntry', {
              output: note.widgetId ?? '',
              from: note.from ?? '',
              to: note.to ?? ''
            })
          )
        )
      })
  ],
  [
    'led_pin_cleared',
    (notes) =>
      t('dashboard.transfer.pinsCleared', {
        count: notes.length,
        list: list(
          notes.map((note) =>
            t('dashboard.transfer.clearedEntry', {
              output: note.widgetId ?? '',
              from: note.from ?? ''
            })
          )
        )
      })
  ],
  [
    'board_key_cleared',
    (notes) =>
      t('dashboard.transfer.keysCleared', {
        list: list(notes.map((note) => t('controls.boardKeys.key', { number: note.from ?? 0 })))
      })
  ],
  [
    'widget_off_display',
    (notes, to) =>
      t('dashboard.transfer.widgetsOffDisplay', {
        count: notes.length,
        width: to.width,
        height: to.height,
        list: list(notes.map(label))
      })
  ]
]

export function transferReportLines(result: LayoutTransferResult): string[] {
  const { to, notes } = result
  return [
    sizeLine(result),
    ...NOTE_LINES.flatMap(([kind, line]) => {
      const found = notes.filter((note) => note.kind === kind)
      return found.length > 0 ? [line(found, to)] : []
    })
  ]
}

function sizeLine({ from, to, fit, scale }: LayoutTransferResult): string {
  const sizes = t('dashboard.transfer.sizes', {
    fromWidth: from.width,
    fromHeight: from.height,
    toWidth: to.width,
    toHeight: to.height
  })
  if (to.width === 0 || to.height === 0) return t('dashboard.transfer.noDisplay')
  if (from.width === to.width && from.height === to.height) {
    return t('dashboard.transfer.sameSize', { width: to.width, height: to.height })
  }
  if (fit === 'stretch') {
    return t('dashboard.transfer.stretched', { x: trim(scale.x), y: trim(scale.y), sizes })
  }
  return t('dashboard.transfer.scaled', { scale: trim(scale.min), sizes })
}

function label(note: LayoutTransferNote): string {
  return t('dashboard.transfer.widgetLabel', {
    name: note.widgetId ?? note.widgetType ?? t('dashboard.transfer.unnamedWidget'),
    number: note.screenIndex + 1
  })
}

function list(entries: readonly string[]): string {
  return formatList(entries, NAMES_SHOWN)
}

function trim(scale: number): string {
  return String(Number(scale.toFixed(2)))
}
