import { describe, expect, it } from 'vitest'
import {
  GetAdminHandheldReportsSchema,
  GetAdminPcReportsSchema,
  GetPendingHandheldReportsSchema,
  GetPendingPcReportsSchema,
  GetProcessedHandheldReportsSchema,
  GetProcessedPcReportsSchema,
} from './report-review-query.schemas'

describe.each([
  { name: 'pending Handheld Reports', schema: GetPendingHandheldReportsSchema },
  { name: 'pending PC Reports', schema: GetPendingPcReportsSchema },
  { name: 'processed Handheld Reports', schema: GetProcessedHandheldReportsSchema },
  { name: 'processed PC Reports', schema: GetProcessedPcReportsSchema },
  { name: 'all Handheld Reports', schema: GetAdminHandheldReportsSchema },
  { name: 'all PC Reports', schema: GetAdminPcReportsSchema },
])('admin query for $name', ({ schema }) => {
  it.each([{ page: 0 }, { page: -1 }, { limit: 0 }, { limit: -5 }])('rejects %o', (input) => {
    expect(schema.safeParse(input).success).toBe(false)
  })

  it('accepts the first page and cleared filters', () => {
    const cleared = {
      search: null,
      sortField: null,
      sortDirection: null,
      statusFilter: null,
      filterStatus: null,
      systemFilter: null,
      emulatorFilter: null,
    }
    expect(schema.safeParse({ page: 1, limit: 10, ...cleared }).success).toBe(true)
  })
})
