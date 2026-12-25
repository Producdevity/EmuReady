import { isIncludedIn } from 'remeda'
import { z } from 'zod'
import { useUrlParams } from '@/hooks/useUrlParams'
import { useUrlSearch } from '@/hooks/useUrlSearch'

export const USER_PAGE_TABS = ['listings', 'pcListings', 'votes', 'bookmarks'] as const
export type UserPageTab = (typeof USER_PAGE_TABS)[number]

const PAGE_PARAMS = {
  listings: 'listingsPage',
  pcListings: 'pcListingsPage',
  votes: 'votesPage',
} as const
export type ReportTab = keyof typeof PAGE_PARAMS

const FILTERS = ['rating', 'system', 'emulator', 'device'] as const
export type UserReportFilter = (typeof FILTERS)[number]

/** The tab, search, filters and pages of a user page, kept in the address. */
export function useUserPageState() {
  const { params, changeParams } = useUrlParams()
  const [searchText, setSearchText, search] = useUrlSearch({ params, changeParams: changeResults })

  /** Other results start at their first page. */
  function changeResults(change: (params: URLSearchParams) => void) {
    changeParams((next) => {
      change(next)
      Object.values(PAGE_PARAMS).forEach((name) => next.delete(name))
    })
  }

  function setParam(params: URLSearchParams, name: string, value: string) {
    if (value) params.set(name, value)
    else params.delete(name)
  }

  const tab = params.get('tab')

  return {
    /** Null without a tab in the address. */
    tab: isIncludedIn(tab, USER_PAGE_TABS) ? tab : null,
    setTab: (next: UserPageTab) => changeResults((params) => params.set('tab', next)),

    searchText,
    setSearchText,
    search,

    filters: {
      rating: z.coerce.number().int().positive().safeParse(params.get('rating')).data,
      system: z.uuid().safeParse(params.get('system')).data,
      emulator: params.get('emulator') || undefined,
      device: params.get('device') || undefined,
    },
    setFilter: (filter: UserReportFilter, value: string) =>
      changeResults((params) => setParam(params, filter, value)),
    clearResults: () =>
      changeResults((params) => ['search', ...FILTERS].forEach((name) => params.delete(name))),

    getPage: (reports: ReportTab) =>
      Math.max(1, Math.trunc(Number(params.get(PAGE_PARAMS[reports]))) || 1),
    setPage: (reports: ReportTab, page: number) =>
      changeParams((params) => setParam(params, PAGE_PARAMS[reports], page > 1 ? `${page}` : '')),
  }
}
