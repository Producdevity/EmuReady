import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ReactNode } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import AdminAuditLogsClientPage from '@/app/admin/audit-logs/AdminAuditLogsClientPage'
import AdminPermissionLogsClientPage from '@/app/admin/permission-logs/AdminPermissionLogsClientPage'
import AdminTrustLogsClientPage from '@/app/admin/trust-logs/AdminTrustLogsClientPage'
import { ConfirmDialogProvider } from '@/components/ui'
import { createApiWrapper } from '@/test/api'
import { pickChoice } from '@/test/choices'
import { AuditAction, AuditEntityType, PermissionActionType, Role } from '@orm'

vi.mock('@/lib/toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }))
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}))

const summary = { totalLogs: 1, logsLast24h: 1, logsLast7d: 1, logsLast30d: 1 }
const pagination = {
  total: 1,
  pages: 1,
  page: 1,
  limit: 50,
  offset: 0,
  hasNextPage: false,
  hasPreviousPage: false,
}
const osei = { id: 'osei', name: 'Osei', email: 'osei@emuready.test', role: Role.ADMIN }
const auditLogs = vi.fn<(input: unknown) => unknown>()
const permissionLogs = vi.fn<(input: unknown) => unknown>()
const runBonus = vi.fn<(input: unknown) => unknown>()

beforeEach(() => {
  vi.clearAllMocks()
  window.history.replaceState(null, '', '/admin/logs')
  auditLogs.mockResolvedValue({
    logs: [
      {
        id: 'log-1',
        action: AuditAction.BAN,
        entityType: AuditEntityType.USER_BAN,
        entityId: 'ban-1',
        actor: osei,
        targetUser: { ...osei, id: 'kofi', name: 'Kofi' },
        ipAddress: '203.0.113.24',
        userAgent: null,
        requestId: null,
        metadata: { reason: 'Vote manipulation' },
        createdAt: new Date(),
      },
    ],
    pagination,
  })
  permissionLogs.mockResolvedValue({
    logs: [
      {
        id: 'log-2',
        action: PermissionActionType.PERMISSION_DELETED,
        permission: null,
        targetRole: null,
        user: osei,
        metadata: { deletedPermission: { label: 'Give badges' } },
        createdAt: new Date(),
      },
    ],
    pagination,
  })
  runBonus.mockResolvedValue({ processedUsers: 3, errors: [] })
})

function show(page: ReactNode) {
  render(<ConfirmDialogProvider>{page}</ConfirmDialogProvider>, {
    wrapper: createApiWrapper({
      'auditLogs.stats': () => ({ summary }),
      'auditLogs.get': auditLogs,
      'permissionLogs.stats': () => ({ summary }),
      'permissionLogs.get': permissionLogs,
      'trust.getTrustStats': () => ({ totalActions: 1, totalUsers: 1, levelDistribution: [] }),
      'trust.getTrustLogs': () => ({ logs: [], pagination: { ...pagination, total: 0 } }),
      'trust.runMonthlyActiveBonus': runBonus,
    }),
  })
}

it('says what happened and opens the details of an entry', async () => {
  show(<AdminAuditLogsClientPage />)
  const entry = await screen.findByRole('button', { name: /Banned Kofi/ })
  expect(screen.queryByText('203.0.113.24')).not.toBeInTheDocument()
  await userEvent.click(entry)
  expect(screen.getByText('203.0.113.24')).toBeVisible()
  expect(screen.getByText(/Vote manipulation/)).toBeVisible()
})

it('sends whole days as moments the server accepts', async () => {
  window.history.replaceState(null, '', '/admin/audit-logs?from=2026-12-01&to=2026-12-02')
  show(<AdminAuditLogsClientPage />)
  await waitFor(() =>
    expect(auditLogs).toHaveBeenCalledWith(
      expect.objectContaining({
        dateFrom: new Date(2026, 11, 1).toISOString(),
        dateTo: new Date(2026, 11, 2, 23, 59, 59, 999).toISOString(),
      }),
    ),
  )
})

it('sorts the log by who did it', async () => {
  show(<AdminAuditLogsClientPage />)
  pickChoice(await screen.findByRole('combobox', { name: 'Sort' }), 'By who did it')
  expect(auditLogs).toHaveBeenLastCalledWith(
    expect.objectContaining({ sortField: 'actorId', sortDirection: 'asc' }),
  )
})

it('sends the search of the permission log to the server', async () => {
  window.history.replaceState(null, '', '/admin/permission-logs?search=badges')
  show(<AdminPermissionLogsClientPage />)
  expect(await screen.findByText('Deleted the permission Give badges')).toBeVisible()
  expect(permissionLogs).toHaveBeenCalledWith(expect.objectContaining({ search: 'badges' }))
})

it('gives the monthly bonus only after the question', async () => {
  show(<AdminTrustLogsClientPage />)
  await userEvent.click(await screen.findByRole('button', { name: 'Run monthly bonus' }))
  await screen.findByRole('alertdialog')
  expect(runBonus).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Run bonus' }))
  await waitFor(() => expect(runBonus).toHaveBeenCalledOnce())
})
