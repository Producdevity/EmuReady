import { type ReactNode, useState } from 'react'
import { RATING_COUNT } from '@/data/ratings'
import { OPTION_FILTER_TEXT } from '@/features/reports/browse/client/filters/option-filters'
import { type ReportFilterControls } from '@/features/reports/browse/client/filters/useReportFilters'
import {
  chosenIds,
  withOptions,
  withoutOptions,
} from '@/features/reports/browse/shared/filter-edits'
import {
  type FilterOption,
  type OptionFilter,
} from '@/features/reports/browse/shared/report-browse.schemas'
import { api } from '@/lib/api'
import { formatCountLabel } from '@/utils/text'
import { getOptionSections, hasReports, searchOptions } from './option-sections'
import { OptionColumnHeader } from './OptionColumnHeader'
import { OptionGroupList } from './OptionGroupList'
import { OptionRow } from './OptionRow'
import { OptionWithoutReports } from './OptionWithoutReports'
import { panelHeadingClassName } from './panel-classes'
import { PanelBackButton } from './PanelBackButton'
import { PanelError } from './PanelError'
import { PanelFrame } from './PanelFrame'
import { PanelSearch } from './PanelSearch'
import { PanelSkeleton } from './PanelSkeleton'

const SEARCH_FROM = 12

interface View {
  filter: OptionFilter
  search: string
  openGroup: string | null
  /** The options chosen before the panel opened. Rows keep their place after a click. */
  pinnedIds: string[]
}

const FIRST_VIEW = { search: '', openGroup: null }

interface Props {
  controls: ReportFilterControls
  filter: OptionFilter
  title?: string
  tabs?: ReactNode
  onClose: () => void
}

export function OptionPanel(props: Props) {
  const { controls, filter } = props
  const { filters, applied } = controls
  const text = OPTION_FILTER_TEXT[filter]
  const ids = chosenIds(filters, filter)
  const [view, setView] = useState<View>(() => ({ filter, ...FIRST_VIEW, pinnedIds: ids }))
  if (view.filter !== filter) setView({ filter, ...FIRST_VIEW, pinnedIds: ids })
  const { search, openGroup } = view

  const optionsQuery = api.reportBrowse.options.useQuery(
    { filters: { ...withoutOptions(applied, filter), minRating: RATING_COUNT }, filter },
    {
      enabled: controls.isReady,
      placeholderData: (previous, query) =>
        query?.queryKey[1]?.input?.filter === filter ? previous : undefined,
    },
  )
  const options = optionsQuery.data ?? []
  const available = options.filter(hasReports)
  const found = searchOptions(options, search)
  const sections = getOptionSections(options, {
    pinnedIds: view.pinnedIds,
    mineIds: getMineIds(),
  })
  const groupOptions = available.filter((option) => option.group === openGroup)
  const isSearching = search.trim() !== ''

  function getMineIds() {
    if (filter === 'deviceIds') return controls.myDevices.devices.map((device) => device.id)
    return filter === 'gpuIds' ? controls.myGraphics.map((card) => card.id) : []
  }

  function choose(nextIds: string[]) {
    controls.change(withOptions(filters, filter, nextIds), {
      name: text.event,
      labels: options.filter((option) => nextIds.includes(option.id)).map(({ name }) => name),
    })
  }

  function showSameChip(option: FilterOption) {
    const next = withOptions(filters, filter, [...new Set([...ids, option.id])])
    if (next.type !== 'handheld') return
    controls.change({ ...next, sameChip: true }, { name: 'same_chip', labels: [option.name] })
  }

  function renderSection(title: string, sectionOptions: FilterOption[]) {
    if (sectionOptions.length === 0) return null
    return (
      <section aria-label={title}>
        <h3 className={panelHeadingClassName}>{title}</h3>
        <ul>
          {sectionOptions.map((option) => (
            <OptionRow
              key={option.id}
              name={option.name}
              detail={option.detail}
              ratings={option.ratings}
              minRating={filters.minRating}
              isSelected={ids.includes(option.id)}
              onToggle={() =>
                choose(
                  ids.includes(option.id)
                    ? ids.filter((id) => id !== option.id)
                    : [...ids, option.id],
                )
              }
            />
          ))}
        </ul>
      </section>
    )
  }

  function renderFound() {
    if (found.withReports.length + found.withoutReportsCount === 0) {
      return (
        <p className="px-4 py-4 text-soft">{`No ${text.noun}s found for “${search.trim()}”.`}</p>
      )
    }
    return (
      <>
        {renderSection(formatCountLabel(text.noun, found.withReports.length), found.withReports)}
        {found.withoutReportsCount > 0 && (
          <section aria-label="No matching reports">
            <h3 className={panelHeadingClassName}>
              {`No matching reports, ${found.withoutReportsCount}`}
            </h3>
            <ul>
              {found.withoutReports.map((option) => (
                <OptionWithoutReports
                  key={option.id}
                  name={option.name}
                  detail={option.detail}
                  onUseSameChip={
                    filter === 'deviceIds' && option.detail ? () => showSameChip(option) : undefined
                  }
                />
              ))}
            </ul>
          </section>
        )}
      </>
    )
  }

  function renderSections() {
    const hasOthers = sections.pinned.length + sections.mine.length > 0
    const restTitle =
      sections.groups.length > 0 || !hasOthers ? 'Most reports first' : `All ${text.noun}s`
    return (
      <>
        {renderSection('Selected', sections.pinned)}
        {renderSection(filter === 'gpuIds' ? 'My PC' : 'My device', sections.mine)}
        {renderSection(sections.groups.length > 0 ? 'Most reports' : restTitle, sections.rest)}
        {sections.groups.length > 0 && (
          <OptionGroupList
            title={text.groups}
            groups={sections.groups}
            onOpen={(name) => setView({ ...view, openGroup: name })}
          />
        )}
      </>
    )
  }

  function renderBody() {
    if (optionsQuery.isError && !optionsQuery.data) {
      const subject = `${text.noun[0].toUpperCase()}${text.noun.slice(1)}s`
      return <PanelError subject={subject} onRetry={() => void optionsQuery.refetch()} />
    }
    if (!optionsQuery.data) return <PanelSkeleton />

    return (
      <>
        <OptionColumnHeader
          title={`${formatCountLabel(text.noun, available.length)} with reports`}
        />
        {!isSearching && openGroup !== null && (
          <>
            <PanelBackButton
              label={`All ${text.groups.toLowerCase()}`}
              onClick={() => setView({ ...view, openGroup: null })}
            />
            {renderSection(
              `${openGroup}, ${formatCountLabel(text.noun, groupOptions.length)}`,
              groupOptions,
            )}
          </>
        )}
        {!isSearching && openGroup === null && renderSections()}
        {isSearching && renderFound()}
      </>
    )
  }

  return (
    <PanelFrame
      title={props.title ?? text.title}
      onClose={props.onClose}
      controls={
        <>
          {props.tabs}
          {options.length > SEARCH_FROM && (
            <PanelSearch
              label={`Search ${formatCountLabel(text.noun, options.length)}`}
              value={search}
              onChange={(value) => setView({ ...view, search: value })}
            />
          )}
        </>
      }
    >
      {renderBody()}
    </PanelFrame>
  )
}
