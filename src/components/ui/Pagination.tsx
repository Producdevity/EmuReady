'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Fragment } from 'react'
import { cn } from '@/lib/utils'
import { PaginationButton } from './PaginationButton'
import { getShownPages } from './shown-pages'

interface Props {
  page: number
  totalPages: number
  totalItems: number
  itemsPerPage: number
  onPageChange: (page: number) => void
}

export function Pagination(props: Props) {
  const { page, totalPages, totalItems, itemsPerPage, onPageChange } = props
  if (totalPages <= 1) return null

  const first = (page - 1) * itemsPerPage + 1
  const last = Math.min(page * itemsPerPage, totalItems)
  const shown = getShownPages(page, totalPages)

  return (
    <nav
      aria-label="Pagination"
      className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 desk:justify-between"
    >
      <p className="whitespace-nowrap text-soft tabular-nums">
        {`${first.toLocaleString('en')} to ${last.toLocaleString('en')} of ${totalItems.toLocaleString('en')}`}
      </p>
      <div className="flex items-center gap-1.5 max-desk:gap-1">
        <PaginationButton
          label="Go to previous page"
          disabled={page === 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft aria-hidden />
        </PaginationButton>
        {shown.map((number, index) => (
          <Fragment key={number}>
            {index > 0 && number - (shown[index - 1] ?? 0) > 1 && (
              <span aria-hidden className="text-soft">
                …
              </span>
            )}
            <PaginationButton
              label={`Go to page ${number}`}
              isCurrent={number === page}
              onClick={() => onPageChange(number)}
              className={cn(
                number !== 1 && number !== totalPages && number !== page && 'max-[23.4rem]:hidden',
              )}
            >
              {number.toLocaleString('en')}
            </PaginationButton>
          </Fragment>
        ))}
        <PaginationButton
          label="Go to next page"
          disabled={page === totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRight aria-hidden />
        </PaginationButton>
      </div>
    </nav>
  )
}
