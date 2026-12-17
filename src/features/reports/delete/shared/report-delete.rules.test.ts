import { describe, expect, it } from 'vitest'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus } from '@orm'
import { canDeleteReport } from './report-delete.rules'

const author = { id: 'author', permissions: [] }
const stranger = { id: 'stranger', permissions: [] }
const admin = { id: 'admin', permissions: [PERMISSIONS.DELETE_ANY_LISTING] }

function report(status: ApprovalStatus) {
  return { authorId: author.id, status }
}

describe('canDeleteReport', () => {
  it('lets authors delete their own pending report', () => {
    expect(canDeleteReport(report(ApprovalStatus.PENDING), author)).toBe(true)
  })

  it('stops authors once the report has been reviewed', () => {
    expect(canDeleteReport(report(ApprovalStatus.APPROVED), author)).toBe(false)
    expect(canDeleteReport(report(ApprovalStatus.REJECTED), author)).toBe(false)
  })

  it('stops everyone else without the permission', () => {
    expect(canDeleteReport(report(ApprovalStatus.PENDING), stranger)).toBe(false)
    expect(canDeleteReport(report(ApprovalStatus.PENDING), null)).toBe(false)
  })

  it('lets DELETE_ANY_LISTING holders delete any report', () => {
    expect(canDeleteReport(report(ApprovalStatus.APPROVED), admin)).toBe(true)
    expect(canDeleteReport({ authorId: null, status: ApprovalStatus.APPROVED }, admin)).toBe(true)
  })
})
