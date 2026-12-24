import { describe, expect, it } from 'vitest'
import { ApprovalStatus, Role } from '@orm'
import { handheldReportListWhere, pcReportListWhere } from './report-list-where'

const USER_ID = 'user-123'
const member = { id: USER_ID, role: Role.USER, permissions: [] }
const visitor = { id: null, role: null, permissions: null }

describe('report list search', () => {
  it.each([
    { reportType: 'handheld', where: handheldReportListWhere({ viewer: member, search: '   ' }) },
    { reportType: 'PC', where: pcReportListWhere({ viewer: member, search: '   ' }) },
  ])('ignores a search of only spaces for $reportType reports', ({ where }) => {
    expect(JSON.stringify(where)).not.toContain('contains')
  })
})

describe('report list visibility', () => {
  it("scopes a profile's reports to the author and keeps the viewer's block list", () => {
    const where = handheldReportListWhere(
      { authorId: 'author-1', viewer: member, approvalStatus: ApprovalStatus.APPROVED },
      ['author-1'],
    )
    expect(where.AND).toContainEqual({ authorId: 'author-1' })
    expect(where.AND).toContainEqual({ status: ApprovalStatus.APPROVED })
    expect(where.AND).toContainEqual({ NOT: { author: { id: { in: ['author-1'] } } } })
  })

  it('leaves NSFW games out unless the viewer turned them on', () => {
    expect(handheldReportListWhere({ viewer: visitor }).game).toMatchObject({ isErotic: false })
    expect(handheldReportListWhere({ viewer: visitor, showNsfw: true }).game).not.toHaveProperty(
      'isErotic',
    )
  })

  it('leaves Windows games out of PC reports unless asked to keep them', () => {
    expect(pcReportListWhere({ viewer: visitor }).game).toHaveProperty('system')
    expect(
      pcReportListWhere({ viewer: visitor, includeWindowsGames: true }).game,
    ).not.toHaveProperty('system')
  })

  it('matches PC reports without a GPU as integrated graphics, also next to chosen GPUs', () => {
    expect(pcReportListWhere({ viewer: visitor, integratedGraphics: true }).gpuId).toBeNull()
    expect(
      pcReportListWhere({ viewer: visitor, integratedGraphics: true, gpuIds: ['gpu-1'] }).OR,
    ).toEqual([{ gpuId: null }, { gpuId: { in: ['gpu-1'] } }])
    expect(pcReportListWhere({ viewer: visitor, gpuIds: ['gpu-1'] }).gpuId).toEqual({
      in: ['gpu-1'],
    })
  })

  it('applies both memory bounds', () => {
    expect(pcReportListWhere({ viewer: visitor, memoryMin: 8, memoryMax: 32 }).memorySize).toEqual({
      gte: 8,
      lte: 32,
    })
  })
})
