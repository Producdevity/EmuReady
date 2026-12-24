import { describe, expect, it } from 'vitest'
import { handheldReportOrderBy, pcReportOrderBy } from './report-list-order'

const newestFirst = [{ createdAt: 'desc' }, { id: 'desc' }]

describe.each([
  { kind: 'handheld', orderBy: handheldReportOrderBy },
  { kind: 'PC', orderBy: pcReportOrderBy },
])('$kind report order', ({ orderBy }) => {
  it('is newest first by default', () => {
    expect(orderBy()).toEqual(newestFirst)
  })

  it('breaks ties by date and id', () => {
    expect(orderBy({ sortField: 'successRate', sortDirection: 'asc' })).toEqual([
      { successRate: 'asc' },
      ...newestFirst,
    ])
    expect(orderBy({ sortField: 'performance.rank', sortDirection: 'asc' })).toEqual([
      { performance: { rank: 'asc' } },
      { successRate: 'desc' },
      ...newestFirst,
    ])
  })

  it('reverses the ids together with the dates', () => {
    expect(orderBy({ sortField: 'createdAt', sortDirection: 'asc' })).toEqual([
      { createdAt: 'asc' },
      { id: 'asc' },
    ])
  })
})
