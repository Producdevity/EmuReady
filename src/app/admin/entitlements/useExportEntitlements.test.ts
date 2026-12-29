import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { exportCsv } from '@/utils/export-csv'
import { EntitlementSource, EntitlementStatus } from '@orm'
import { useExportEntitlements } from './useExportEntitlements'

vi.mock('@/lib/toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }))
vi.mock('@/utils/export-csv', () => ({ exportCsv: vi.fn() }))

it('collects every page, because the server returns 100 rows at most', async () => {
  const list = vi.fn<(input: unknown) => unknown>(() => ({
    items: [
      {
        user: { id: 'user', email: 'tarn@emuready.test' },
        source: EntitlementSource.PLAY,
        status: EntitlementStatus.ACTIVE,
        referenceId: 'GPA.1',
        grantedAt: new Date('2026-12-01'),
        revokedAt: null,
      },
    ],
    pagination: { total: 2, pages: 2, page: 1, limit: 100 },
  }))
  const { result } = renderHook(() => useExportEntitlements(), {
    wrapper: createApiWrapper({ 'adminEntitlements.list': list }),
  })

  await act(() => result.current.exportEntitlements({ status: EntitlementStatus.ACTIVE }))

  expect(list.mock.calls.map(([input]) => input)).toEqual([
    { status: EntitlementStatus.ACTIVE, page: 1, limit: 100 },
    { status: EntitlementStatus.ACTIVE, page: 2, limit: 100 },
  ])
  expect(vi.mocked(exportCsv).mock.calls[0]?.[0].rows).toHaveLength(2)
})
