import {
  infiniteQueryOptions,
  keepPreviousData,
  useInfiniteQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { CACHE_DURATIONS, LOOKUP_PAGINATION } from '@/data/constants'
import useDebouncedValue from '@/hooks/useDebouncedValue'
import { filterOptions, mergeOptions } from './option-helpers'
import { type OptionResults, type RemoteOptions, type SelectOption } from './types'

const SEARCH_DEBOUNCE_MS = 250
const PAGE_SIZE = LOOKUP_PAGINATION.DEFAULT_LIMIT

export function getOptionsQuery<TOption extends SelectOption>(
  source: RemoteOptions<TOption>,
  term: string,
) {
  return infiniteQueryOptions({
    queryKey: [...source.queryKey, 'option-pages', term],
    queryFn: (context) =>
      source.loadPage({
        search: term || undefined,
        limit: PAGE_SIZE,
        offset: context.pageParam,
      }),
    initialPageParam: 0,
    staleTime: CACHE_DURATIONS.SHORT,
    getNextPageParam: (lastPage, pages) =>
      lastPage.hasMore ? pages.length * PAGE_SIZE : undefined,
  })
}

export function useRemoteOptions<TOption extends SelectOption>(
  source: RemoteOptions<TOption>,
  search: string,
): OptionResults<TOption> {
  const queryClient = useQueryClient()
  const term = search.trim()
  const debouncedTerm = useDebouncedValue(term, SEARCH_DEBOUNCE_MS)
  const minSearchLength = source.minSearchLength ?? 0
  const isTooShort = term.length < minSearchLength
  const isLoaded = queryClient.getQueryData(getOptionsQuery(source, term).queryKey) !== undefined
  const loadedTerm = isLoaded ? term : debouncedTerm

  const query = useInfiniteQuery({
    ...getOptionsQuery(source, loadedTerm),
    enabled: loadedTerm.length >= minSearchLength,
    placeholderData: keepPreviousData,
  })

  const fixedOptions = filterOptions(source.fixedOptions ?? [], search)
  const pages = isTooShort ? [] : (query.data?.pages ?? [])
  const isStale = !isTooShort && (term !== loadedTerm || query.isPlaceholderData)
  const loadedOptions = pages.flatMap((page) => page.options)

  return {
    options: mergeOptions(
      fixedOptions,
      isStale ? filterOptions(loadedOptions, search) : loadedOptions,
    ),
    hasMore: !isTooShort && !isStale && query.hasNextPage,
    loadMore: () => {
      if (!query.isFetching) void query.fetchNextPage()
    },
    isLoading: !isTooShort && (isStale || query.isFetching),
    hasError: !isTooShort && !isStale && query.isError,
    retry: () => {
      if (query.isFetchNextPageError) void query.fetchNextPage()
      else void query.refetch()
    },
    notice: pages[0]?.notice,
    requiredSearchLength: isTooShort ? minSearchLength : undefined,
  }
}
