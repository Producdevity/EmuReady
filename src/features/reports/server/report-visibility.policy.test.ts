import { describe, expect, it } from 'vitest'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, Role } from '@orm/client'
import {
  reportAuthorVisibilityWhere,
  reportDetailWhere,
  reportStatusWhere,
  type ReportViewer,
} from './report-visibility.policy'

const visitor: ReportViewer = { id: null, role: null, permissions: null }
const member: ReportViewer = { id: 'member', role: Role.USER, permissions: [] }
const developer: ReportViewer = { id: 'developer', role: Role.DEVELOPER, permissions: [] }
const moderator: ReportViewer = { id: 'moderator', role: Role.MODERATOR, permissions: [] }
const grantedApprover: ReportViewer = {
  id: 'approver',
  role: Role.USER,
  permissions: [PERMISSIONS.APPROVE_LISTINGS],
}

describe('reportDetailWhere', () => {
  it('finds any report by id for reviewers of every report', () => {
    expect(reportDetailWhere('report', moderator)).toEqual({ id: 'report' })
    expect(reportDetailWhere('report', grantedApprover)).toEqual({ id: 'report' })
  })

  it('limits visitors to approved reports', () => {
    expect(reportDetailWhere('report', visitor).AND).toContainEqual({
      OR: [{ status: ApprovalStatus.APPROVED }],
    })
  })

  it('adds pending reports of verified emulators for developers', () => {
    expect(reportDetailWhere('report', developer).AND).toContainEqual({
      OR: [
        { status: ApprovalStatus.APPROVED },
        { status: ApprovalStatus.PENDING, authorId: 'developer' },
        {
          status: ApprovalStatus.PENDING,
          emulator: { verifiedDevelopers: { some: { userId: 'developer' } } },
        },
      ],
    })
  })
})

describe('reportStatusWhere', () => {
  it('lets reviewers list every status, or the one they ask for', () => {
    expect(reportStatusWhere(moderator)).toBeUndefined()
    expect(reportStatusWhere(grantedApprover)).toBeUndefined()
    expect(reportStatusWhere(grantedApprover, ApprovalStatus.PENDING)).toEqual({
      status: ApprovalStatus.PENDING,
    })
  })

  it('limits members asking for pending or rejected reports to their own', () => {
    for (const status of [ApprovalStatus.PENDING, ApprovalStatus.REJECTED]) {
      expect(reportStatusWhere(member, status)).toEqual({ status, authorId: 'member' })
    }
  })

  it('matches nothing when a visitor asks for pending or rejected reports', () => {
    for (const status of [ApprovalStatus.PENDING, ApprovalStatus.REJECTED]) {
      expect(reportStatusWhere(visitor, status)).toEqual({ status, authorId: { in: [] } })
    }
  })

  it('shows members approved reports and their own pending ones', () => {
    expect(reportStatusWhere(member)).toEqual({
      OR: [
        { status: ApprovalStatus.APPROVED },
        { status: ApprovalStatus.PENDING, authorId: 'member' },
      ],
    })
  })

  it('shows visitors approved reports only', () => {
    expect(reportStatusWhere(visitor)).toEqual({ status: ApprovalStatus.APPROVED })
  })
})

describe('reportAuthorVisibilityWhere', () => {
  it('shows reviewers reports of banned authors', () => {
    expect(reportAuthorVisibilityWhere(moderator)).toBeUndefined()
    expect(reportAuthorVisibilityWhere(grantedApprover)).toBeUndefined()
  })

  it('hides banned authors from members, except their own reports', () => {
    expect(reportAuthorVisibilityWhere(member)).toEqual({
      OR: [
        { authorId: null, status: ApprovalStatus.APPROVED },
        {
          author: {
            OR: [{ id: 'member' }, expect.objectContaining({ userBans: expect.any(Object) })],
          },
        },
      ],
    })
  })
})
