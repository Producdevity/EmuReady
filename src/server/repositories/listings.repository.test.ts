import { describe, expect, it } from 'vitest'
import { ApprovalStatus, Prisma, Role } from '@orm'
import { ListingsRepository, type ListingFilters } from './listings.repository'

const FILTERS = {
  userId: 'user-123',
  userRole: Role.USER,
  search: 'zelda',
} satisfies ListingFilters

describe('handheld listing repository query builder', () => {
  it('keeps search and authenticated visibility filters conjunctive', () => {
    const where = ListingsRepository.buildListWhere(FILTERS)

    expect(where).toMatchObject({
      AND: [
        {
          OR: expect.arrayContaining([
            {
              game: {
                title: { contains: FILTERS.search, mode: Prisma.QueryMode.insensitive },
              },
            },
          ]),
        },
        {
          OR: [
            { status: ApprovalStatus.APPROVED },
            { status: ApprovalStatus.PENDING, authorId: FILTERS.userId },
          ],
        },
        {
          OR: [
            { authorId: null, status: ApprovalStatus.APPROVED },
            { author: expect.objectContaining({ OR: expect.any(Array) }) },
          ],
        },
      ],
    })
    expect(where).not.toHaveProperty('OR')
  })

  it("scopes a profile's reports to the author under the viewer's visibility rules", () => {
    const where = ListingsRepository.buildListWhere(
      { authorId: 'author-1', userId: 'viewer-1', approvalStatus: ApprovalStatus.APPROVED },
      ['author-1'],
    )

    expect(where).toMatchObject({ authorId: 'author-1', status: ApprovalStatus.APPROVED })
    expect(where.AND).toEqual([
      {
        OR: [
          { authorId: null, status: ApprovalStatus.APPROVED },
          {
            author: {
              OR: [{ id: 'viewer-1' }, expect.objectContaining({ userBans: expect.anything() })],
            },
          },
        ],
      },
      { NOT: { author: { id: { in: ['author-1'] } } } },
    ])
  })
})
