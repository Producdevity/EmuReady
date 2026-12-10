import { useState } from 'react'
import { LOOKUP_PAGINATION } from '@/data/constants'
import { filterOptions } from './option-helpers'
import { type OptionResults, type SelectOption } from './types'

function noop() {}

export function useStaticOptions<TOption extends SelectOption>(
  options: TOption[],
  search: string,
): OptionResults<TOption> {
  const [rendered, setRendered] = useState({ search, pages: 1 })
  const pages = rendered.search === search ? rendered.pages : 1
  const matches = filterOptions(options, search)
  const limit = pages * LOOKUP_PAGINATION.DEFAULT_LIMIT

  return {
    options: matches.slice(0, limit),
    hasMore: matches.length > limit,
    loadMore: () => setRendered({ search, pages: pages + 1 }),
    isLoading: false,
    isCurrent: () => true,
    hasError: false,
    retry: noop,
  }
}
