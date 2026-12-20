import { describe, expect, it } from 'vitest'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, Prisma, Role } from '@orm'
import { handheldReportListWhere, pcReportListWhere } from './report-list-where'

const USER_ID = 'user-123'
const member = { id: USER_ID, role: Role.USER, permissions: [] }
const visitor = { id: null, role: null, permissions: null }
const mode = Prisma.QueryMode.insensitive

function text(word: string) {
  return { contains: word, mode }
}

const kinds = [
  {
    reportType: 'handheld',
    where: (search: string) => handheldReportListWhere({ viewer: member, search }),
    hardware: (word: string) => [
      { device: { modelName: text(word) } },
      { device: { brand: { name: text(word) } } },
    ],
  },
  {
    reportType: 'pc',
    where: (search: string) =>
      pcReportListWhere({
        viewer: member,
        search,
        includeWindowsGames: true,
      }),
    hardware: (word: string) => [
      { cpu: { modelName: text(word) } },
      { gpu: { modelName: text(word) } },
    ],
  },
] as const

describe.each(kinds)('$reportType report list search', (kind) => {
  function wordMatch(word: string) {
    return {
      OR: [
        { game: { title: text(word) } },
        { emulator: { name: text(word) } },
        { notes: text(word) },
        ...kind.hardware(word),
      ],
    }
  }

  it('requires every word to match the game, emulator, notes or hardware', () => {
    const where = kind.where('  zelda   deck ')
    expect(where.AND).toContainEqual({ AND: [wordMatch('zelda'), wordMatch('deck')] })
  })

  it('keeps the visibility rules next to the search', () => {
    const where = kind.where('zelda')
    expect(where.AND).toContainEqual({
      OR: [
        { status: ApprovalStatus.APPROVED },
        { status: ApprovalStatus.PENDING, authorId: USER_ID },
      ],
    })
    expect(where.AND).toContainEqual({
      OR: [
        { authorId: null, status: ApprovalStatus.APPROVED },
        { author: expect.objectContaining({ OR: expect.any(Array) }) },
      ],
    })
  })

  it('ignores a search of only spaces', () => {
    expect(JSON.stringify(kind.where('   '))).not.toContain('contains')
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

  it('limits a requested pending list to the requester', () => {
    const where = pcReportListWhere({
      viewer: member,
      approvalStatus: ApprovalStatus.PENDING,
    })
    expect(where.AND).toContainEqual({ status: ApprovalStatus.PENDING, authorId: USER_ID })
  })

  it('shows signed-out visitors only approved reports', () => {
    const where = handheldReportListWhere({
      viewer: visitor,
      approvalStatus: ApprovalStatus.REJECTED,
    })
    expect(where.AND).toContainEqual({ status: ApprovalStatus.REJECTED, authorId: { in: [] } })
  })

  it('lets moderators see every status and banned authors', () => {
    const where = handheldReportListWhere({
      viewer: { id: USER_ID, role: Role.MODERATOR, permissions: [] },
    })
    expect(where.AND).toEqual([])
  })

  it('lets anyone who may approve reports see every status and banned authors', () => {
    const where = pcReportListWhere({
      viewer: { id: USER_ID, role: Role.USER, permissions: [PERMISSIONS.APPROVE_LISTINGS] },
    })
    expect(where.AND).toEqual([])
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

  it('applies both memory bounds', () => {
    expect(pcReportListWhere({ viewer: visitor, memoryMin: 8, memoryMax: 32 }).memorySize).toEqual({
      gte: 8,
      lte: 32,
    })
  })
})
