import { describe, expect, it } from 'vitest'
import { type z } from 'zod'
import { refinePaginationOffset } from './pagination'

type Input = Parameters<typeof refinePaginationOffset>[0]

function issuesOf(input: Input, pagePath?: string[]) {
  const issues: Parameters<z.RefinementCtx['addIssue']>[0][] = []
  refinePaginationOffset(input, { addIssue: (issue) => issues.push(issue) }, pagePath)
  return issues
}

const LAST_SAFE_PAGE = Math.floor(Number.MAX_SAFE_INTEGER / 20) + 1

describe('the offset a page leads to', () => {
  it.each([
    { input: { offset: Number.MAX_SAFE_INTEGER + 1, limit: 20 }, path: ['offset'] },
    { input: { offset: -1, limit: 20 }, path: ['offset'] },
    { input: { page: LAST_SAFE_PAGE + 1, limit: 20 }, path: ['page'] },
  ])('is refused for $input', ({ input, path }) => {
    expect(issuesOf(input)).toEqual([expect.objectContaining({ path })])
  })

  it.each([{ limit: 20 }, { page: LAST_SAFE_PAGE, limit: 20 }, { page: 1, offset: -1, limit: 20 }])(
    'is accepted for %j',
    (input) => {
      expect(issuesOf(input)).toEqual([])
    },
  )

  it('is reported on the field that holds the page', () => {
    const input = { page: Number.MAX_SAFE_INTEGER, limit: 12 }
    expect(issuesOf(input, ['listingsPage'])).toEqual([
      expect.objectContaining({ path: ['listingsPage'] }),
    ])
  })
})
