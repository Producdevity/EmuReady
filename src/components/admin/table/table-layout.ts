import { type AdminColumn, type AdminTitleColumn } from './admin-table.types'

const COLUMN_GAP = 1
const MENU_WIDTH = 2.5
const ROW_PADDING = 2.5

type SizedColumn<TRow> = Pick<AdminColumn<TRow> | AdminTitleColumn<TRow>, 'width' | 'grow'>

/** Table elements in one grid, so the columns of all rows line up and keep a smallest width. */
export function getTableLayout<TRow>(columns: readonly SizedColumn<TRow>[], hasMenu: boolean) {
  const tracks = columns.map((column) =>
    column.grow ? `minmax(${column.width}rem, ${column.grow}fr)` : `${column.width}rem`,
  )
  const widths = columns.map((column) => column.width)
  if (hasMenu) {
    tracks.push(`${MENU_WIDTH}rem`)
    widths.push(MENU_WIDTH)
  }
  const total = widths.reduce((sum, width) => sum + width, 0)

  return {
    row: { gridTemplateColumns: tracks.join(' '), columnGap: `${COLUMN_GAP}rem` },
    minWidth: `${total + (widths.length - 1) * COLUMN_GAP + ROW_PADDING}rem`,
  }
}
