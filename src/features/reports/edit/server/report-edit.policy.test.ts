import { describe, expect, it } from 'vitest'
import { ApprovalStatus, Role } from '@orm'
import { getReportEditAccess } from './report-edit.policy'

const NOW = new Date('2026-12-10T12:00:00Z')
const author = { id: 'author-1', role: Role.AUTHOR }

function report(status: ApprovalStatus, minutesSinceApproval?: number) {
  return {
    authorId: author.id,
    status,
    processedAt:
      minutesSinceApproval === undefined
        ? null
        : new Date(NOW.getTime() - minutesSinceApproval * 60_000),
  }
}

describe('getReportEditAccess', () => {
  it('lets the author edit a pending report without a time limit', () => {
    expect(getReportEditAccess(report(ApprovalStatus.PENDING), author, NOW)).toEqual({
      canEdit: true,
      grant: 'pending',
      remainingMinutes: null,
    })
  })

  it.each([
    [0, 60],
    [59.5, 0],
    [60, 0],
  ])('lets the author edit %s minutes after approval', (minutes, remainingMinutes) => {
    expect(getReportEditAccess(report(ApprovalStatus.APPROVED, minutes), author, NOW)).toEqual({
      canEdit: true,
      grant: 'edit-window',
      remainingMinutes,
    })
  })

  it.each([
    ['after the edit window', report(ApprovalStatus.APPROVED, 61), 'window-closed'],
    ['without an approval time', report(ApprovalStatus.APPROVED), 'window-closed'],
    ['once it is rejected', report(ApprovalStatus.REJECTED, 1), 'rejected'],
  ])('refuses the author %s', (_case, target, refusal) => {
    expect(getReportEditAccess(target, author, NOW)).toEqual({
      canEdit: false,
      refusal,
    })
  })

  it('refuses everyone else, also while the report is pending', () => {
    const other = { id: 'other-1', role: Role.DEVELOPER }
    expect(getReportEditAccess(report(ApprovalStatus.PENDING), other, NOW)).toEqual({
      canEdit: false,
      refusal: 'not-owner',
    })
  })

  it.each([
    report(ApprovalStatus.PENDING),
    report(ApprovalStatus.REJECTED, 500),
    report(ApprovalStatus.APPROVED, 500),
  ])('lets a moderator edit any report: $status', (target) => {
    const moderator = { id: 'moderator-1', role: Role.MODERATOR }
    expect(getReportEditAccess(target, moderator, NOW)).toEqual({
      canEdit: true,
      grant: 'moderator',
      remainingMinutes: null,
    })
  })

  it('treats a moderator as a moderator on their own report', () => {
    const moderator = { id: author.id, role: Role.MODERATOR }
    expect(getReportEditAccess(report(ApprovalStatus.PENDING), moderator, NOW)).toMatchObject({
      grant: 'moderator',
    })
  })
})
