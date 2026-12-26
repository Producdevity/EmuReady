import { type ReactNode } from 'react'
import { Pagination, SortSelect } from '@/components/ui'
import { WIDE_QUERY } from '@/data/breakpoints'
import { REPORT_KINDS } from '@/data/report-kinds'
import { BrowseLayout } from '@/features/reports/browse/client/BrowseLayout'
import { MoreReports } from '@/features/reports/browse/client/results/MoreReports'
import { NoResults } from '@/features/reports/browse/client/results/NoResults'
import { ResultsArea } from '@/features/reports/browse/client/results/ResultsArea'
import { TitleSkeleton } from '@/features/reports/browse/client/results/TitleSkeleton'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import useMounted from '@/hooks/useMounted'
import { cn } from '@/lib/utils'
import { formatCountLabel } from '@/utils/text'
import { AddReportLink } from './AddReportLink'
import { ColumnsMenu } from './ColumnsMenu'
import { getPhoneSorts } from './phone-sorts'
import { GAME_COLUMNS } from './report-columns'
import { type ReportRow } from './report-row'
import { ReportCards } from './ReportCards'
import { ReportSkeletons } from './ReportSkeletons'
import { ReportTable } from './ReportTable'
import { type ReportListState } from './useReportList'

interface Props {
  browser: ReportListState
  renderSaveButton: (report: ReportRow) => ReactNode
  /** Stands above the filters, with the title of the page. */
  header?: ReactNode
  /** Stands below the reports. */
  footer?: ReactNode
  /** Inside a page that has its own width and title. */
  isEmbedded?: boolean
}

export function ReportsBrowser(props: Props) {
  const { browser } = props
  const { type, panels, controls, summary, list, reportsQuery, reports, pagination } = browser
  const isWide = useMediaQuery(WIDE_QUERY)
  const isMounted = useMounted()
  const noun = REPORT_KINDS[type].label
  const phoneSorts = getPhoneSorts(
    browser.allColumns.filter((column) => !browser.gameId || !GAME_COLUMNS.includes(column.key)),
  )

  return (
    <BrowseLayout
      controls={controls}
      summary={summary}
      panels={panels}
      header={props.header}
      isEmbedded={props.isEmbedded}
      hidesSystem={browser.gameId !== undefined}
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
          options={phoneSorts}
          value={`${list.sort}:${list.sortDirection}`}
          onChange={(value) => {
            const chosen = phoneSorts.find((option) => option.value === value)
            if (chosen) browser.setSort(chosen.sort, chosen.sortDirection)
          }}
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
        {/* The rows still change their height, and a press on a link that moves away is lost. */}
        <div className={cn(!controls.isSettled && 'invisible')}>
          {pagination && (
            <Pagination
              page={pagination.page}
              totalPages={pagination.pages}
              totalItems={pagination.total}
              itemsPerPage={pagination.limit}
              onPageChange={browser.setPage}
            />
          )}
          {pagination && (
            <MoreReports controls={controls} summary={summary} total={pagination.total} />
          )}
          {reports && reports.length > 0 && !browser.gameId && (
            <div className="mt-8 flex justify-center">
              <AddReportLink type={type} size="sm" />
            </div>
          )}
          {props.footer}
        </div>
      </ResultsArea>
    </BrowseLayout>
  )

  function renderReports(rows: ReportRow[]) {
    if (rows.length === 0) {
      return (
        <NoResults
          controls={controls}
          onClear={browser.clear}
          addLink={<AddReportLink type={type} gameId={browser.gameId} />}
        />
      )
    }
    // While another type loads, the rows of the previous one are still on screen.
    if (!isWide) {
      return (
        <>
          <div className="desk:hidden">
            <ReportCards
              type={reportsQuery.data?.type ?? type}
              reports={rows}
              sameColumns={browser.gameId ? browser.sameColumns : []}
              viewer={browser.viewer}
              renderSaveButton={props.renderSaveButton}
            />
          </div>
          {/* The columns of the table depend on its width, which only the browser knows. */}
          {!isMounted && (
            <div className="max-desk:hidden">
              <ReportSkeletons rows={rows.length} />
            </div>
          )}
        </>
      )
    }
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
