import { renderHook } from '@testing-library/react'
import { getQueryKey } from '@trpc/react-query'
import { expect, it } from 'vitest'
import { api } from '@/lib/api'
import { createApiWrapper, createTestQueryClient } from '@/test/api'
import { useRefreshReportLists } from './useRefreshReportLists'

it('marks the public lists and counts of reports as old', async () => {
  const queryClient = createTestQueryClient()
  const lists = [
    api.reportBrowse.reports,
    api.reportBrowse.games,
    api.reportBrowse.optionTotals,
    api.reportRatings.counts,
    api.gameReports.handheld,
    api.gameReports.answer,
    api.reportHistory.get,
    api.listings.get,
    api.pcListings.get,
  ].map((procedure) => getQueryKey(procedure))
  const openReport = getQueryKey(api.listings.byId, { id: 'report-1' }, 'query')
  for (const key of [...lists, openReport]) queryClient.setQueryData(key, {})

  const { result } = renderHook(useRefreshReportLists, {
    wrapper: createApiWrapper({}, queryClient),
  })
  await result.current()

  for (const key of lists) {
    expect(queryClient.getQueryState(key)?.isInvalidated, JSON.stringify(key)).toBe(true)
  }
  expect(queryClient.getQueryState(openReport)?.isInvalidated).toBe(false)
})
