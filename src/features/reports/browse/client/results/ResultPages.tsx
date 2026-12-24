import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Fragment } from 'react'
import { countText } from '@/features/reports/browse/client/filters/filter-text'
import { PageButton } from './PageButton'
import { getShownPages } from './shown-pages'

interface Props {
  page: number
  pages: number
  total: number
  itemsPerPage: number
  /** For one page of results, such as "12 games". */
  noun: string
  onPageChange: (page: number) => void
}

export function ResultPages(props: Props) {
  const { page, pages, total, itemsPerPage, onPageChange } = props
  if (total === 0) return null
  if (pages <= 1) {
    return <p className="mt-6 text-center text-soft tabular-nums">{countText(props.noun, total)}</p>
  }

  const first = (page - 1) * itemsPerPage + 1
  const last = Math.min(page * itemsPerPage, total)
  const shown = getShownPages(page, pages)

  return (
    <nav
      aria-label="Pagination"
      className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 desk:justify-between"
    >
      <p className="whitespace-nowrap text-soft tabular-nums">
        {`${first.toLocaleString('en')} to ${last.toLocaleString('en')} of ${total.toLocaleString('en')}`}
      </p>
      <div className="flex items-center gap-1.5">
        <PageButton
          label="Go to previous page"
          disabled={page === 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft aria-hidden />
        </PageButton>
        {shown.map((number, index) => (
          <Fragment key={number}>
            {index > 0 && number - (shown[index - 1] ?? 0) > 1 && (
              <span aria-hidden className="text-soft">
                …
              </span>
            )}
            <PageButton
              label={`Go to page ${number}`}
              isCurrent={number === page}
              onClick={() => onPageChange(number)}
            >
              {number.toLocaleString('en')}
            </PageButton>
          </Fragment>
        ))}
        <PageButton
          label="Go to next page"
          disabled={page === pages}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRight aria-hidden />
        </PageButton>
      </div>
    </nav>
  )
}
