import { describe, expect, it } from 'vitest'
import { addressQuery } from '@/features/reports/shared/address-params'
import { readGameList, readReportList, writeGameList, writeReportList } from './list-address'

describe('the reports list in the address', () => {
  it('opens with the newest reports', () => {
    const list = readReportList(new URLSearchParams(), 25)
    expect(list).toEqual({ sort: 'date', sortDirection: 'desc', page: 1, limit: 25 })
  })

  it.each([
    ['sort=rating&page=3', { sort: 'rating', sortDirection: 'asc', page: 3, limit: 25 }],
    ['sort=helpful&limit=50', { sort: 'helpful', sortDirection: 'desc', page: 1, limit: 50 }],
    ['sort=date&sortDirection=asc', { sort: 'date', sortDirection: 'asc', page: 1, limit: 25 }],
  ] as const)('writes and reads %s', (query, list) => {
    const params = new URLSearchParams()
    writeReportList(params, list)
    expect(addressQuery(params)).toBe(query)
    expect(readReportList(params, 25)).toEqual(list)
  })

  it('reads the sort names of older addresses and drops them', () => {
    const params = new URLSearchParams('sortField=performance.rank&sortDirection=desc&limit=10')
    const list = readReportList(params, 50)
    expect(list).toEqual({ sort: 'rating', sortDirection: 'desc', page: 1, limit: 50 })
    writeReportList(params, list)
    expect(addressQuery(params)).toBe('sortDirection=desc&limit=50&sort=rating')
  })

  it.each(['page=0', 'page=-3', 'page=x', 'sort=toString', 'sortField=constructor'])(
    'ignores %s',
    (query) => {
      expect(readReportList(new URLSearchParams(query), 25)).toEqual({
        sort: 'date',
        sortDirection: 'desc',
        page: 1,
        limit: 25,
      })
    },
  )
})

describe('the games list in the address', () => {
  it.each([
    ['', { scope: 'withReports', sort: 'reports', page: 1 }],
    ['listingFilter=all&sort=title&page=2', { scope: 'all', sort: 'title', page: 2 }],
    ['listingFilter=noListings', { scope: 'withoutReports', sort: 'reports', page: 1 }],
  ] as const)('writes and reads "%s"', (query, list) => {
    const params = new URLSearchParams()
    writeGameList(params, list)
    expect(addressQuery(params)).toBe(query)
    expect(readGameList(params)).toEqual(list)
  })

  it('reads the older name for all games', () => {
    expect(readGameList(new URLSearchParams('hideNoListings=false')).scope).toBe('all')
  })
})
