import { describe, expect, it } from 'vitest'
import { ListingsRepository } from '@/server/repositories/listings.repository'
import { buildPcListingListWhere } from '@/server/repositories/pc-listings.repository'
import { ApprovalStatus, Prisma, Role } from '@orm'

const USER_ID = 'user-123'
const mode = Prisma.QueryMode.insensitive

function text(word: string) {
  return { contains: word, mode }
}

const kinds = [
  {
    reportType: 'handheld',
    where: (search: string) =>
      ListingsRepository.buildListWhere({ userId: USER_ID, userRole: Role.USER, search }),
    hardware: (word: string) => [
      { device: { modelName: text(word) } },
      { device: { brand: { name: text(word) } } },
    ],
  },
  {
    reportType: 'pc',
    where: (search: string) =>
      buildPcListingListWhere({
        userId: USER_ID,
        userRole: Role.USER,
        searchTerm: search,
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
    expect(where.OR).toEqual([
      { status: ApprovalStatus.APPROVED },
      { status: ApprovalStatus.PENDING, authorId: USER_ID },
    ])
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
