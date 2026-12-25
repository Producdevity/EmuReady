'use client'

import { ArrowDownWideNarrow, ArrowUpNarrowWide, Search } from 'lucide-react'
import Link from 'next/link'
import { type ReactNode } from 'react'
import { type z } from 'zod'
import { WIDE_QUERY } from '@/components/catalog/CatalogLayout'
import {
  Button,
  EmptyState,
  Input,
  SegmentedTabs,
  Select,
  type SelectChoice,
} from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { type useBookmarkBrowser } from '@/features/bookmarks/client/hooks/useBookmarkBrowser'
import { type BookmarkSortFieldSchema } from '@/features/bookmarks/shared/bookmark-filters.schemas'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { Prisma } from '@orm'
import { BookmarkFilters } from './BookmarkFilters'
import { BookmarkList } from './BookmarkList'

const SORT_OPTIONS: SelectChoice<z.output<typeof BookmarkSortFieldSchema>>[] = [
  { value: 'savedAt', label: 'Date saved' },
  { value: 'title', label: 'Title' },
  { value: 'performance', label: 'Rating' },
  { value: 'successRate', label: 'Helpful votes' },
]

interface Props {
  userId: string
  handheldCount: number | undefined
  pcCount: number | undefined
  ownProfile?: boolean
  browser: ReturnType<typeof useBookmarkBrowser>
  children: ReactNode
}

export function BookmarkBrowser(props: Props) {
  const { browser } = props
  const { filters, changeFilters, variant } = browser
  const isWide = useMediaQuery(WIDE_QUERY)
  const isDescending = filters.sortDirection === Prisma.SortOrder.desc
  const directionLabel = isDescending ? 'Sort ascending' : 'Sort descending'
  const kind = REPORT_KINDS[variant]

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)]">
        <SegmentedTabs
          tabs={[
            { id: 'handheld', label: 'Handheld', count: props.handheldCount },
            { id: 'pc', label: 'PC', count: props.pcCount },
          ]}
          activeTab={variant}
          onTabChange={browser.changeVariant}
        />
        <Input
          type="search"
          aria-label="Search titles"
          placeholder="Search titles"
          leftIcon={<Search aria-hidden className="size-4.5" />}
          value={browser.search}
          onChange={(event) => browser.changeSearch(event.target.value)}
        />
      </div>

      <BookmarkFilters
        browser={browser}
        sort={
          <div className="flex items-end gap-3">
            <div className="min-w-0 flex-1">
              <Select
                label="Sort by"
                hideLabel={!isWide}
                options={SORT_OPTIONS}
                value={filters.sortField}
                onChange={(sortField) => changeFilters({ ...filters, sortField })}
              />
            </div>
            <Button
              variant="secondary"
              size="icon"
              className="size-12"
              aria-label={directionLabel}
              title={directionLabel}
              onClick={() =>
                changeFilters({
                  ...filters,
                  sortDirection: isDescending ? Prisma.SortOrder.asc : Prisma.SortOrder.desc,
                })
              }
            >
              {isDescending ? (
                <ArrowDownWideNarrow aria-hidden />
              ) : (
                <ArrowUpNarrowWide aria-hidden />
              )}
            </Button>
          </div>
        }
      >
        {props.children}
      </BookmarkFilters>

      <BookmarkList
        variant={variant}
        userId={props.userId}
        page={browser.page}
        limit={12}
        search={browser.debouncedSearch}
        filters={filters}
        hasFilters={browser.hasFilters}
        onPageChange={browser.setPage}
        emptyContent={
          <EmptyState title={`No saved ${kind.label}s yet`}>
            {props.ownProfile && (
              <Button variant="secondary" asChild>
                <Link href={kind.path}>{`Open ${kind.label}s`}</Link>
              </Button>
            )}
          </EmptyState>
        }
      />
    </>
  )
}
