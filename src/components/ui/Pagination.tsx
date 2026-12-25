'use client'

import { ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react'
import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { PaginationButton } from './PaginationButton'

const PAGES_AROUND_CURRENT = 2

interface Props {
  page: number
  totalPages: number
  totalItems?: number
  itemsPerPage?: number
  onPageChange: (page: number) => void
  showLabel?: boolean
  pageSizeSelector?: ReactNode
}

export function Pagination(props: Props) {
  const { page, totalPages, totalItems } = props
  const hasPages = totalPages > 1
  const hasLabel = (props.showLabel ?? true) && Boolean(totalItems)
  if (!hasPages && !props.pageSizeSelector && !hasLabel) return null

  const first = Math.max(1, page - PAGES_AROUND_CURRENT)
  const last = Math.min(totalPages, page + PAGES_AROUND_CURRENT)
  const pages = Array.from({ length: last - first + 1 }, (_, index) => first + index)

  return (
    <nav
      aria-label="Pagination"
      className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 md:justify-between"
    >
      {props.pageSizeSelector}
      {hasLabel && totalItems && (
        <p className="text-sm whitespace-nowrap text-soft tabular-nums">
          {getRangeLabel({ page, totalPages, totalItems, itemsPerPage: props.itemsPerPage })}
        </p>
      )}
      {hasPages && (
        <div className="flex items-center gap-1.5 md:ml-auto">
          <PaginationButton
            label="Go to previous page"
            disabled={page === 1}
            onClick={() => props.onPageChange(page - 1)}
          >
            <ChevronLeft aria-hidden />
          </PaginationButton>
          {first > 1 && (
            <PaginationButton
              label="Go to first page"
              onClick={() => props.onPageChange(1)}
              className="max-sm:hidden"
            >
              1
            </PaginationButton>
          )}
          {first > 2 && <MoreHorizontal aria-hidden className="size-4 text-soft max-sm:hidden" />}
          {pages.map((number) => (
            <PaginationButton
              key={number}
              label={`Go to page ${number}`}
              isCurrent={number === page}
              onClick={() => props.onPageChange(number)}
              className={cn(Math.abs(number - page) > 1 && 'max-sm:hidden')}
            >
              {number}
            </PaginationButton>
          ))}
          {last < totalPages - 1 && (
            <MoreHorizontal aria-hidden className="size-4 text-soft max-sm:hidden" />
          )}
          {last < totalPages && (
            <PaginationButton
              label="Go to last page"
              onClick={() => props.onPageChange(totalPages)}
              className="max-sm:hidden"
            >
              {totalPages}
            </PaginationButton>
          )}
          <PaginationButton
            label="Go to next page"
            disabled={page === totalPages}
            onClick={() => props.onPageChange(page + 1)}
          >
            <ChevronRight aria-hidden />
          </PaginationButton>
        </div>
      )}
      {hasPages && (
        <p className="basis-full text-center text-sm text-soft sm:hidden">
          {`Page ${page} of ${totalPages}`}
        </p>
      )}
    </nav>
  )
}

interface Range {
  page: number
  totalPages: number
  totalItems: number
  itemsPerPage?: number
}

function getRangeLabel(range: Range) {
  const itemsPerPage =
    range.itemsPerPage ?? Math.ceil(range.totalItems / Math.max(1, range.totalPages))
  const start = (range.page - 1) * itemsPerPage + 1
  const end = Math.min(range.page * itemsPerPage, range.totalItems)
  return `${start.toLocaleString('en')} to ${end.toLocaleString('en')} of ${range.totalItems.toLocaleString('en')} results`
}
