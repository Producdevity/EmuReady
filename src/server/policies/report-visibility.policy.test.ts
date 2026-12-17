import { describe, expect, it } from 'vitest'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, Role } from '@orm/client'
import { canOpenReport, reportDetailWhere, type ReportViewer } from './report-visibility.policy'

const visitor: ReportViewer = { id: null, role: null, permissions: null }
const author: ReportViewer = { id: 'author', role: Role.USER, permissions: [] }
const developer: ReportViewer = { id: 'developer', role: Role.DEVELOPER, permissions: [] }
const moderator: ReportViewer = { id: 'moderator', role: Role.MODERATOR, permissions: [] }
const grantedApprover: ReportViewer = {
  id: 'approver',
  role: Role.USER,
  permissions: [PERMISSIONS.APPROVE_LISTINGS],
}

const pending = { status: ApprovalStatus.PENDING, authorId: 'author' }

async function opens(viewer: ReportViewer, verifiedForEmulator = false) {
  return canOpenReport(pending, viewer, async () => verifiedForEmulator)
}

describe('canOpenReport', () => {
  it('opens approved reports for everyone', async () => {
    const approved = { status: ApprovalStatus.APPROVED, authorId: 'author' }
    expect(await canOpenReport(approved, visitor, async () => false)).toBe(true)
  })

  it('hides a pending report from people who cannot review it', async () => {
    expect(await opens(visitor)).toBe(false)
    expect(await opens({ id: 'other', role: Role.USER, permissions: [] })).toBe(false)
    expect(await opens(developer, false)).toBe(false)
  })

  it('opens a pending report for its author', async () => {
    expect(await opens(author)).toBe(true)
  })

  it('opens a pending report for everyone who may approve or reject it', async () => {
    expect(await opens(developer, true)).toBe(true)
    expect(await opens(moderator)).toBe(true)
    expect(await opens(grantedApprover)).toBe(true)
  })

  it('hides a rejected report from its author', async () => {
    const rejected = { status: ApprovalStatus.REJECTED, authorId: 'author' }
    expect(await canOpenReport(rejected, author, async () => false)).toBe(false)
    expect(await canOpenReport(rejected, grantedApprover, async () => false)).toBe(true)
  })
})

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
