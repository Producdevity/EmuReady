import { type ReactNode, useCallback, useState } from 'react'
import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
import { type ReportSort } from '@/features/reports/browse/shared/report-browse.schemas'
import { type ListingType } from '@/schemas/common'
import { type SortDirection } from '@/types/api'
import { COLUMN_GAP, fitColumns, type ReportColumn } from './report-columns'
import { type ReportRow } from './report-row'
import { ReportCell } from './ReportCell'
import { ReportColumnHeader } from './ReportColumnHeader'

const ROW_PADDING = 20

interface Props {
  type: ListingType
  reports: ReportRow[]
  columns: ReportColumn[]
  sort: ReportSort
  sortDirection: SortDirection
  onSort: (sort: ReportSort) => void
  renderSaveButton: (report: ReportRow) => ReactNode
}

export function ReportTable(props: Props) {
  const [width, setWidth] = useState(0)
  const columns = width === 0 ? props.columns : fitColumns(props.columns, width - ROW_PADDING * 2)
  const shown = new Set(columns.map((column) => column.key))
  const row = {
    gridTemplateColumns: columns.map(getTrack).join(' '),
    columnGap: COLUMN_GAP,
    paddingInline: ROW_PADDING,
  }

  const measure = useCallback((table: HTMLTableElement) => {
    const update = () => setWidth(table.clientWidth)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(table)
    return () => observer.disconnect()
  }, [])

  return (
    <table ref={measure} className="block w-full text-[0.9375rem]">
      <caption className="sr-only">{`${REPORT_KINDS[props.type].label}s`}</caption>
      <thead className="sticky top-(--header-height) z-10 block bg-ground">
        <tr className="grid min-h-11 items-center " style={row}>
          {columns.map((column) => (
            <ReportColumnHeader
              key={column.key}
              label={column.label}
              direction={column.sort === props.sort ? props.sortDirection : null}
              onSort={column.sort && (() => column.sort && props.onSort(column.sort))}
            />
          ))}
        </tr>
      </thead>
      <tbody className="block inset-lines rounded-list bg-surface">
        {props.reports.map((report) => (
          <tr
            key={report.id}
            className="relative grid min-h-16.5 items-center  py-2.5 first:rounded-t-[inherit] last:rounded-b-[inherit] hover:bg-accent/5"
            style={row}
          >
            {columns.map((column) => (
              <td key={column.key} className="min-w-0">
                <ReportCell
                  report={report}
                  column={column.key}
                  shown={shown}
                  href={reportHref(props.type, report.id)}
                  saveButton={props.renderSaveButton(report)}
                />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function getTrack(column: ReportColumn) {
  return column.share ? `minmax(${column.minWidth}px, ${column.share}fr)` : `${column.minWidth}px`
}
