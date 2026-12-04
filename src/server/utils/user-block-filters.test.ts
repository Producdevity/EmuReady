import { describe, expect, it } from 'vitest'
import { ApprovalStatus } from '@orm'
import {
  andWhere,
  blockBetweenWhere,
  excludeUserIds,
  hiddenAuthorsWhere,
} from './user-block-filters'
import type { Prisma } from '@orm/client'

describe('user block where builders', () => {
  it('adds no filter when nobody is hidden', () => {
    expect(excludeUserIds([])).toBeUndefined()
    expect(hiddenAuthorsWhere([])).toBeUndefined()
  })

  it('excludes hidden authors through the relation so anonymous reports stay visible', () => {
    expect(hiddenAuthorsWhere(['a', 'b'])).toEqual({ NOT: { author: { id: { in: ['a', 'b'] } } } })
  })

  it('appends the condition with AND so existing author filters are kept', () => {
    const where: Prisma.ListingWhereInput = {
      authorId: { in: ['followed'] },
      AND: [{ status: ApprovalStatus.APPROVED }],
    }

    expect(andWhere(where, hiddenAuthorsWhere(['hidden']))).toEqual({
      authorId: { in: ['followed'] },
      AND: [{ status: ApprovalStatus.APPROVED }, { NOT: { author: { id: { in: ['hidden'] } } } }],
    })
  })

  it('wraps a single existing AND condition', () => {
    const where: Prisma.ListingWhereInput = { AND: { gameId: 'g1' } }

    expect(andWhere(where, hiddenAuthorsWhere(['hidden']))).toEqual({
      AND: [{ gameId: 'g1' }, { NOT: { author: { id: { in: ['hidden'] } } } }],
    })
  })

  it('returns the original where when there is no condition', () => {
    const where: Prisma.ListingWhereInput = { gameId: 'g1' }

    expect(andWhere(where, undefined)).toBe(where)
  })

  it('matches blocks in both directions', () => {
    expect(blockBetweenWhere('me', ['x', 'y'])).toEqual({
      OR: [
        { blockerId: 'me', blockedId: { in: ['x', 'y'] } },
        { blockedId: 'me', blockerId: { in: ['x', 'y'] } },
      ],
    })
  })
})
