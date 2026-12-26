import { useId } from 'react'
import { cssColor } from '@shared/color-alpha'
import { arrayOf } from '@shared/configuration-access'
import { type TableColumn, type TableWidgetConfiguration } from '@shared/configuration-schema'
import { previewFontFamily } from '@/features/font-library/font-face-store'
import { completePlacement } from '../../dashboard-editor'
import { type Placement, markupId } from '../canvas-geometry'
import { WidgetFrameShape } from './frame-shape'
import { cornerReserve } from '@shared/widget-box'
import { contentArea, paintedColor } from '../preview-geometry-paint'
import type { PreviewStyle, PreviewValues } from '../values/preview-values'

const SEPARATOR = '|'
const SAMPLE_NAMES = ['VERSTAPPEN', 'HAMILTON', 'LECLERC', 'NORRIS', 'ALONSO', 'RUSSELL', 'SAINZ', 'PIASTRI', 'GASLY', 'OCON', 'ALBON']
const DEFAULT_ROW_HEIGHT = 24
const DEFAULT_ROW_GAP = 2
const DEFAULT_FONT_SIZE = 12
const FILL_RADIUS = 3
const PLAYER_SAMPLE_ROW = 5

function sampleRow(index: number): string {
  const position = index + 1
  const gap = index === 0 ? '' : `+${(index * 1.734).toFixed(3)}`
  return [position, 'GT3', 1, SAMPLE_NAMES[index] ?? 'DRIVER', gap, 90123 + index * 211, 89456 + index * 177, index === PLAYER_SAMPLE_ROW ? 1 : 0, 1, index === 0 ? 2 : 1].join(SEPARATOR)
}

function rowText(values: PreviewValues, binding: string | undefined, index: number): string | undefined {
  if (!values.started()) return sampleRow(index)
  const value = values.read(binding)
  return value.available && value.text ? value.text : undefined
}

function anchor(alignment: TableColumn['alignment']): { x: (left: number, width: number) => number; anchor: 'start' | 'middle' | 'end' } {
  if (alignment === 'left' || alignment === 'top_left' || alignment === 'bottom_left') return { x: (left) => left, anchor: 'start' }
  if (alignment === 'right' || alignment === 'top_right' || alignment === 'bottom_right') return { x: (left, width) => left + width, anchor: 'end' }
  return { x: (left, width) => left + width / 2, anchor: 'middle' }
}

function innerBox(placement: Placement, configuration: TableWidgetConfiguration): Placement {
  const border = configuration.border?.width_px ?? 0
  const reserve = cornerReserve(configuration.border?.radius_px ?? 0, border)
  const content = contentArea(placement, border, configuration.padding)
  return { x: content.x + reserve, y: content.y + reserve, width: Math.max(0, content.width - 2 * reserve), height: Math.max(0, content.height - 2 * reserve) }
}

function classColor(configuration: TableWidgetConfiguration, cells: string[]): string | undefined {
  const index = Number(cells[(configuration.class_cell ?? 0) - 1])
  if (!Number.isInteger(index) || index < 1) return undefined
  const colors = [configuration.class_1_color, configuration.class_2_color, configuration.class_3_color, configuration.class_4_color]
  return paintedColor(colors[Math.min(index, colors.length) - 1])
}

function stateColor(column: TableColumn, cells: string[]): string | undefined {
  if (!column.state_cell) return undefined
  const colors = [column.state_0_color, column.state_1_color, column.state_2_color]
  const index = Number(cells[column.state_cell - 1])
  return Number.isInteger(index) && index >= 0 && index < colors.length ? paintedColor(colors[index]) : undefined
}

export function TablePreview({ configuration, values, style }: { configuration: TableWidgetConfiguration; values: PreviewValues; style: PreviewStyle }): React.JSX.Element | null {
  const clipId = markupId(useId())
  const placement = completePlacement(configuration.placement)
  if (!placement) return null
  const inner = innerBox(placement, configuration)
  const height = configuration.row_height_px ?? DEFAULT_ROW_HEIGHT
  const pitch = height + (configuration.row_gap_px ?? DEFAULT_ROW_GAP)
  const columns = arrayOf(configuration.columns)
  return (
    <WidgetFrameShape placement={placement} configuration={configuration} style={style}>
      <clipPath id={clipId}>
        <rect {...inner} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        {arrayOf(configuration.rows).map((row, index) => {
          const text = rowText(values, row.binding, index)
          if (!text) return null
          const cells = text.split(SEPARATOR)
          const top = inner.y + index * pitch
          const player = (configuration.player_cell ?? 0) > 0 && cells[(configuration.player_cell ?? 0) - 1] === '1'
          const background = player ? paintedColor(configuration.player_row_color) ?? paintedColor(configuration.row_color) : paintedColor(configuration.row_color)
          const byClass = classColor(configuration, cells)
          return (
            <g key={index}>
              {background ? <rect x={inner.x} y={top} width={inner.width} height={height} fill={background} /> : null}
              {columns.map((column, columnIndex) => {
                const left = inner.x + (column.x_px ?? 0)
                const width = column.width_px ?? 40
                const place = anchor(column.alignment)
                const color = stateColor(column, cells) ?? (player && !column.class_fill ? paintedColor(configuration.player_text_color) : undefined) ?? cssColor(column.color ?? '#FFFFFF')
                return (
                  <g key={columnIndex}>
                    {column.class_fill && byClass ? <rect x={left} y={top} width={width} height={height} rx={FILL_RADIUS} fill={byClass} /> : null}
                    <text className="whitespace-pre" x={place.x(left, width)} y={top + height / 2} textAnchor={place.anchor} dominantBaseline="central" fill={color} fontFamily={column.font?.family ? previewFontFamily(column.font.family) : undefined} fontSize={column.font?.size_px ?? DEFAULT_FONT_SIZE}>
                      {cells[(column.cell ?? 1) - 1] ?? ''}
                    </text>
                  </g>
                )
              })}
            </g>
          )
        })}
      </g>
    </WidgetFrameShape>
  )
}
