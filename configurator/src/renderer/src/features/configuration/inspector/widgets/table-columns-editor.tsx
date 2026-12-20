import { arrayOf } from '@shared/configuration-access'
import { MAXIMUM_TABLE_COLUMNS, TEXT_ALIGNMENT_VALUES, type TableColumn, type TableWidgetConfiguration } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { CheckboxField, ColorField, NumberField, OptionalColorField, SelectField } from '@/components/form/fields'
import { FontEditor } from '../font-fields'
import { Group } from '@/components/form/Group'
import { GROUP_ICONS } from '../icons'
import { AddButton, RemoveButton } from '@/components/form/edit-buttons'

type Widget = TableWidgetConfiguration
type Update = (mutation: (next: Widget) => void) => void
type StateKey = 'state_0_color' | 'state_1_color' | 'state_2_color'

const STATE_KEYS: StateKey[] = ['state_0_color', 'state_1_color', 'state_2_color']

const DEFAULT_COLUMN: TableColumn = { cell: 1, x_px: 0, width_px: 40, color: '#FFFFFF' }
const DEFAULT_FONT_SIZE = 12

function withColor(column: TableColumn, key: StateKey, value: TableColumn[StateKey]): TableColumn {
  const copy = { ...column }
  if (value === undefined) delete copy[key]
  else copy[key] = value
  return copy
}

function ColumnCard({ column, index, update }: { column: TableColumn; index: number; update: Update }): React.JSX.Element {
  const change = (patch: Partial<TableColumn>): void => update((next) => { next.columns = arrayOf(next.columns).map((entry, at) => (at === index ? { ...entry, ...patch } : entry)) })
  return (
    <div className="space-y-1.5 rounded-md border p-2">
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground">{t('inspector.tableEditor.columnNumber', { number: index + 1 })}</span>
        <RemoveButton
          label={t('inspector.tableEditor.removeColumnNumber', { number: index + 1 })}
          onClick={() => update((next) => { next.columns = arrayOf(next.columns).filter((_, at) => at !== index) })}
        />
      </div>
      <NumberField
        label={t('inspector.tableEditor.cell')}
        hint={t('inspector.hints.table.cell')}
        value={column.cell ?? 1}
        min={1}
        max={16}
        onChange={(cell) => change({ cell })}
      />
      <NumberField
        label={t('inspector.tableEditor.left')}
        hint={t('inspector.hints.table.left')}
        suffix="px"
        value={column.x_px ?? 0}
        min={0}
        onChange={(x_px) => change({ x_px })}
      />
      <NumberField
        label={t('inspector.tableEditor.width')}
        hint={t('inspector.hints.table.width')}
        suffix="px"
        value={column.width_px ?? 40}
        min={1}
        onChange={(width_px) => change({ width_px })}
      />
      <SelectField
        label={t('inspector.tableEditor.alignment')}
        hint={t('inspector.hints.table.alignment')}
        value={column.alignment ?? 'center'}
        options={TEXT_ALIGNMENT_VALUES}
        onChange={(alignment) => change({ alignment: alignment })}
      />
      <ColorField
        label={t('inspector.tableEditor.color')}
        hint={t('inspector.hints.table.color')}
        value={column.color ?? '#FFFFFF'}
        onChange={(color) => change({ color })}
      />
      <CheckboxField
        label={t('inspector.tableEditor.classFill')}
        hint={t('inspector.hints.table.classFill')}
        checked={column.class_fill ?? false}
        onChange={(class_fill) => change({ class_fill })}
      />
      <NumberField
        label={t('inspector.tableEditor.stateCell')}
        hint={t('inspector.hints.table.stateCell')}
        value={column.state_cell ?? 0}
        min={0}
        max={16}
        onChange={(state_cell) => change({ state_cell })}
      />
      {(column.state_cell ?? 0) > 0
        ? STATE_KEYS.map((key, state) => (
            <OptionalColorField
              key={key}
              label={t('inspector.tableEditor.stateColor', { number: state })}
              hint={t('inspector.hints.table.stateColor')}
              value={column[key]}
              onChange={(value) => update((next) => { next.columns = arrayOf(next.columns).map((entry, at) => (at === index ? withColor(entry, key, value) : entry)) })}
            />
          ))
        : null}
      <FontEditor font={column.font} defaultSizePx={DEFAULT_FONT_SIZE} onChange={(font) => change({ font })} />
    </div>
  )
}

export function TableColumnsGroup({ widget, update }: { widget: Widget; update: Update }): React.JSX.Element {
  const columns = arrayOf(widget.columns)
  return (
    <Group
      id="TableColumns"
      title={t('inspector.tableEditor.columns')}
      icon={GROUP_ICONS.segments}
      hint={t('inspector.hints.table.columns')}
      summary={String(columns.length)}
    >
      {columns.map((column, index) => <ColumnCard key={index} column={column} index={index} update={update} />)}
      {columns.length < MAXIMUM_TABLE_COLUMNS ? (
        <AddButton
          label={t('inspector.tableEditor.addColumn')}
          onClick={() => update((next) => { const last = arrayOf(next.columns).at(-1); next.columns = [...arrayOf(next.columns), { ...DEFAULT_COLUMN, ...(last?.font ? { font: last.font } : {}), x_px: (last?.x_px ?? 0) + (last?.width_px ?? 0) }] })}
        />
      ) : null}
    </Group>
  )
}
