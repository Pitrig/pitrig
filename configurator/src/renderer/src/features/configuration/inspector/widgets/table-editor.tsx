import { arrayOf } from '@shared/configuration-access'
import { MAXIMUM_TABLE_ROWS, type TableWidgetConfiguration } from '@shared/configuration-schema'
import { fieldBounds } from '@shared/validate/ranges'
import { t } from '@shared/ui-text'
import { type WidgetSelection, mutateSelectedWidget } from '../../dashboard-editor'
import { ConditionsEditor } from '../ConditionsEditor'
import { NumberField, OptionalColorField } from '@/components/form/fields'
import { Group } from '@/components/form/Group'
import { GROUP_ICONS } from '../icons'
import { BoxEditor, TitleEditor } from '../styling-editors'
import { TableColumnsGroup } from './table-columns-editor'
import { TelemetryBindingField } from '../telemetry-picker/TelemetryBindingField'
import { AddButton, RemoveButton } from '@/components/form/edit-buttons'

type Widget = TableWidgetConfiguration
type Update = (mutation: (next: Widget) => void) => void
type NumberKey = 'row_height_px' | 'row_gap_px' | 'player_cell' | 'class_cell'
type ColorKey = 'row_color' | 'player_row_color' | 'player_text_color' | 'class_1_color' | 'class_2_color' | 'class_3_color' | 'class_4_color'

const NUMBER_DEFAULTS = { row_height_px: 24, row_gap_px: 2, player_cell: 0, class_cell: 0 } as const satisfies Record<NumberKey, number>
const CLASS_KEYS = ['class_1_color', 'class_2_color', 'class_3_color', 'class_4_color'] as const

function TableNumber({
  widget,
  field,
  label,
  hint,
  suffix,
  update
}: {
  widget: Widget
  field: NumberKey
  label: string
  hint: string
  suffix?: string
  update: Update
}): React.JSX.Element {
  const fallback = NUMBER_DEFAULTS[field]
  return <NumberField
    label={label}
    hint={hint}
    suffix={suffix}
    value={widget[field] ?? fallback}
    {...fieldBounds('table', field)}
    modified={(widget[field] ?? fallback) !== fallback}
    onReset={() => update((next) => { delete next[field] })}
    onChange={(value) => update((next) => { next[field] = value })}
  />
}

function TableColor({
  widget,
  field,
  label,
  hint,
  update
}: {
  widget: Widget
  field: ColorKey
  label: string
  hint: string
  update: Update
}): React.JSX.Element {
  return <OptionalColorField
    label={label}
    hint={hint}
    value={widget[field]}
    onChange={(value) => update((next) => { if (value === undefined) delete next[field]; else next[field] = value })}
  />
}

function RowsGroup({ widget, update }: { widget: Widget; update: Update }): React.JSX.Element {
  const rows = arrayOf(widget.rows)
  return (
    <Group id="TableRows" title={t('inspector.tableEditor.rows')} icon={GROUP_ICONS.data} hint={t('inspector.hints.table.rows')} summary={String(rows.length)}>
      {rows.map((row, index) => (
        <div key={index} className="flex items-end gap-1.5">
          <div className="min-w-0 flex-1">
            <TelemetryBindingField
              label={t('inspector.tableEditor.rowNumber', { number: index + 1 })}
              hint={t('inspector.hints.table.row')}
              value={row.binding ?? ''}
              onChange={(binding) => update((next) => { next.rows = arrayOf(next.rows).map((entry, at) => (at === index ? { binding } : entry)) })}
            />
          </div>
          <RemoveButton
            label={t('inspector.tableEditor.removeRowNumber', { number: index + 1 })}
            onClick={() => update((next) => { next.rows = arrayOf(next.rows).filter((_, at) => at !== index) })}
          />
        </div>
      ))}
      {rows.length < MAXIMUM_TABLE_ROWS ? <AddButton label={t('inspector.tableEditor.addRow')} onClick={() => update((next) => { next.rows = [...arrayOf(next.rows), { binding: '' }] })} /> : null}
      <TableNumber
        widget={widget}
        field="row_height_px"
        label={t('inspector.tableEditor.rowHeight')}
        hint={t('inspector.hints.table.rowHeight')}
        suffix="px"
        update={update}
      />
      <TableNumber
        widget={widget}
        field="row_gap_px"
        label={t('inspector.tableEditor.rowGap')}
        hint={t('inspector.hints.table.rowGap')}
        suffix="px"
        update={update}
      />
      <TableColor widget={widget} field="row_color" label={t('inspector.tableEditor.rowColor')} hint={t('inspector.hints.table.rowColor')} update={update} />
    </Group>
  )
}

function HighlightGroup({ widget, update }: { widget: Widget; update: Update }): React.JSX.Element {
  return (
    <Group id="TableHighlight" title={t('inspector.tableEditor.highlight')} icon={GROUP_ICONS.classes} hint={t('inspector.hints.table.highlight')}>
      <TableNumber
        widget={widget}
        field="player_cell"
        label={t('inspector.tableEditor.playerCell')}
        hint={t('inspector.hints.table.playerCell')}
        update={update}
      />
      <TableColor
        widget={widget}
        field="player_row_color"
        label={t('inspector.tableEditor.playerRow')}
        hint={t('inspector.hints.table.playerRow')}
        update={update}
      />
      <TableColor
        widget={widget}
        field="player_text_color"
        label={t('inspector.tableEditor.playerText')}
        hint={t('inspector.hints.table.playerText')}
        update={update}
      />
      <TableNumber
        widget={widget}
        field="class_cell"
        label={t('inspector.tableEditor.classCell')}
        hint={t('inspector.hints.table.classCell')}
        update={update}
      />
      {CLASS_KEYS.map((field, index) => (
        <TableColor
          key={field}
          widget={widget}
          field={field}
          label={t('inspector.trackMapEditor.classNumber', { number: index + 1 })}
          hint={t('inspector.hints.trackMap.classColor')}
          update={update}
        />
      ))}
    </Group>
  )
}

export function TableEditor({ selection, widget }: { selection: WidgetSelection; widget: Widget }): React.JSX.Element {
  const update: Update = (mutation) => mutateSelectedWidget(selection, (next) => mutation(next as Widget))
  return (
    <>
      <RowsGroup widget={widget} update={update} />
      <TableColumnsGroup widget={widget} update={update} />
      <HighlightGroup widget={widget} update={update} />
      <TitleEditor widget={widget} update={update} />
      <BoxEditor widget={widget} update={update} />
      <ConditionsEditor widget={widget} update={update} />
    </>
  )
}
