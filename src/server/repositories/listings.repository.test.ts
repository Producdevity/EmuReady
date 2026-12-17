import { describe, expect, it } from 'vitest'
import { ApprovalStatus } from '@orm'
import { ListingsRepository } from './listings.repository'

describe('handheld listing repository query builder', () => {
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
