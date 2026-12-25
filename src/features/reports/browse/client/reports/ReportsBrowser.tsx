import { type ReactNode } from 'react'
import { SortSelect } from '@/components/ui'
import { WIDE_QUERY } from '@/data/breakpoints'
import { REPORT_KINDS } from '@/data/report-kinds'
import { BrowseLayout } from '@/features/reports/browse/client/BrowseLayout'
import { MoreReports } from '@/features/reports/browse/client/results/MoreReports'
import { NoResults } from '@/features/reports/browse/client/results/NoResults'
import { ResultPages } from '@/features/reports/browse/client/results/ResultPages'
import { ResultsArea } from '@/features/reports/browse/client/results/ResultsArea'
import { TitleSkeleton } from '@/features/reports/browse/client/results/TitleSkeleton'
import { type ReportSort } from '@/features/reports/browse/shared/report-browse.schemas'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { formatCountLabel } from '@/utils/text'
import { AddReportLink } from './AddReportLink'
import { ColumnsMenu } from './ColumnsMenu'
import { type ReportColumn } from './report-columns'
import { type ReportRow } from './report-row'
import { ReportCards } from './ReportCards'
import { ReportSkeletons } from './ReportSkeletons'
import { ReportTable } from './ReportTable'
import { type ReportsBrowserState } from './useReportsBrowser'

const PHONE_SORTS: { value: ReportSort; label: string }[] = [
  { value: 'date', label: 'Newest' },
  { value: 'helpful', label: 'Most helpful votes' },
  { value: 'rating', label: 'Best rating' },
]

interface Props {
  browser: ReportsBrowserState
  renderSaveButton: (report: ReportRow) => ReactNode
  /** Stands below the reports. */
  footer?: ReactNode
}

export function ReportsBrowser(props: Props) {
  const { browser } = props
  const { type, panels, controls, summary, list, reportsQuery, reports, pagination } = browser
  const isWide = useMediaQuery(WIDE_QUERY)
  const noun = REPORT_KINDS[type].label

  return (
    <BrowseLayout
      controls={controls}
      summary={summary}
      panels={panels}
      searchLabel="Search in these reports"
      title={getTitle()}
      showLabel={
        pagination ? `Show ${formatCountLabel('report', pagination.total)}` : 'Show reports'
      }
      onClear={browser.clear}
      wideControls={
        <ColumnsMenu
          columns={browser.columns}
          visibility={browser.visibility}
          limit={list.limit}
          onLimitChange={browser.setLimit}
        />
      }
      phoneControls={
        <SortSelect
          options={getPhoneSorts(list.sort, browser.columns)}
          value={list.sort}
          onChange={browser.setSort}
        />
      }
    >
      <ResultsArea
        query={reportsQuery}
        subject="Reports"
        hasData={reports !== undefined}
        skeleton={<ReportSkeletons />}
      >
        {reports && renderReports(reports)}
        {pagination && (
          <ResultPages
            page={pagination.page}
            pages={pagination.pages}
            total={pagination.total}
            itemsPerPage={pagination.limit}
            onPageChange={browser.setPage}
          />
        )}
        {pagination && (
          <MoreReports controls={controls} summary={summary} total={pagination.total} />
        )}
        {reports && reports.length > 0 && (
          <div className="mt-8 flex justify-center">
            <AddReportLink type={type} size="sm" />
          </div>
        )}
        {props.footer}
      </ResultsArea>
    </BrowseLayout>
  )

  function renderReports(rows: ReportRow[]) {
    if (rows.length === 0) {
      return (
        <NoResults
          controls={controls}
          onClear={browser.clear}
          addLink={<AddReportLink type={type} />}
        />
      )
    }
    // While another type loads, the rows of the previous one are still on screen.
    if (!isWide) return <ReportCards type={reportsQuery.data?.type ?? type} reports={rows} />
    return (
      <ReportTable
        type={reportsQuery.data?.type ?? type}
        reports={rows}
        columns={browser.shownColumns}
        sameColumns={browser.sameColumns}
        sort={list.sort}
        sortDirection={list.sortDirection}
        onSort={browser.sortBy}
        renderSaveButton={props.renderSaveButton}
      />
    )
  }

  function getTitle() {
    if (pagination) return formatCountLabel(noun, pagination.total)
    return reportsQuery.isError ? `${noun}s` : <TitleSkeleton noun={`${noun}s`} />
  }
}

/** Keeps an order that was chosen on a wide screen in the list. */
function getPhoneSorts(sort: ReportSort, columns: ReportColumn[]) {
  if (PHONE_SORTS.some((option) => option.value === sort)) return PHONE_SORTS
  const column = columns.find((item) => item.sort === sort)
  return column ? [...PHONE_SORTS, { value: sort, label: column.label }] : PHONE_SORTS
}
