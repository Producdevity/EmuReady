import { beforeEach, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { ReportStatus, Role } from '@orm'
import { mobileAdminRouter } from './admin'

vi.unmock('@orm')
vi.unmock('@orm/client')
vi.mock('@/server/db', () => ({ prisma: {} }))

const updateListingReportStatus = vi.hoisted(() => vi.fn())
vi.mock('@/server/services/report-moderation.service', () => ({
  ReportModerationService: class {
    updateListingReportStatus = updateListingReportStatus
  },
}))

const ADMIN_ID = '00000000-0000-4000-8000-000000000001'
const REPORT_ID = '00000000-0000-4000-8000-000000000002'

const admin = mobileAdminRouter.createCaller({
  prisma,
  headers: new Headers(),
  apiKey: null,
  viewerId: ADMIN_ID,
  session: {
    user: {
      id: ADMIN_ID,
      email: null,
      name: null,
      role: Role.ADMIN,
      permissions: [],
      showNsfw: false,
    },
  },
})

beforeEach(() => {
  vi.clearAllMocks()
})

it('moderates an abuse report through the shared moderation service', async () => {
  const updated = { id: REPORT_ID, status: ReportStatus.DISMISSED }
  updateListingReportStatus.mockResolvedValue(updated)

  const result = await admin.updateReportStatus({
    reportId: REPORT_ID,
    status: ReportStatus.DISMISSED,
    notes: 'Not a violation',
  })

  expect(updateListingReportStatus).toHaveBeenCalledExactlyOnceWith({
    id: REPORT_ID,
    status: ReportStatus.DISMISSED,
    reviewNotes: 'Not a violation',
    reviewerId: ADMIN_ID,
  })
  expect(result).toEqual(updated)
})
