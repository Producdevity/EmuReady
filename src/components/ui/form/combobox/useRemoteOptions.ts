import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import { LOOKUP_PAGINATION } from '@/data/constants'
import useDebouncedValue from '@/hooks/useDebouncedValue'
import { filterOptions, mergeOptions } from './option-helpers'
import { type OptionResults, type RemoteOptions, type SelectOption } from './types'

const SEARCH_DEBOUNCE_MS = 250
const PAGE_SIZE = LOOKUP_PAGINATION.DEFAULT_LIMIT

export function useRemoteOptions<TOption extends SelectOption>(
  source: RemoteOptions<TOption>,
  search: string,
): OptionResults<TOption> {
  const term = search.trim()
  const debouncedTerm = useDebouncedValue(term, SEARCH_DEBOUNCE_MS)
  const minSearchLength = source.minSearchLength ?? 0
  const isTooShort = term.length < minSearchLength

  const query = useInfiniteQuery({
    queryKey: [...source.queryKey, 'option-pages', debouncedTerm],
    queryFn: (context) =>
      source.loadPage({
        search: debouncedTerm || undefined,
        limit: PAGE_SIZE,
        offset: context.pageParam,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, pages) =>
      lastPage.hasMore ? pages.length * PAGE_SIZE : undefined,
    enabled: debouncedTerm.length >= minSearchLength,
    placeholderData: keepPreviousData,
  })

  const fixedOptions = filterOptions(source.fixedOptions ?? [], search)
  const pages = isTooShort ? [] : (query.data?.pages ?? [])
  const isStale = !isTooShort && (term !== debouncedTerm || query.isPlaceholderData)

  return {
    options: mergeOptions(
      fixedOptions,
      pages.flatMap((page) => page.options),
    ),
    hasMore: !isTooShort && !isStale && query.hasNextPage,
    loadMore: () => {
      if (!query.isFetching) void query.fetchNextPage()
    },
    isLoading: !isTooShort && (isStale || query.isFetching),
    isCurrent: (option) => !isStale || fixedOptions.some((fixed) => fixed.id === option.id),
    hasError: !isTooShort && !isStale && query.isError,
    retry: () => {
      if (query.isFetchNextPageError) void query.fetchNextPage()
      else void query.refetch()
    },
    notice: pages[0]?.notice,
    requiredSearchLength: isTooShort ? minSearchLength : undefined,
  }
}
