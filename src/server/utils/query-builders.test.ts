import { describe, it, expect, vi } from 'vitest'
import { ApprovalStatus, Role } from '@orm/client'
import {
  buildShadowBanFilter,
  buildApprovalStatusFilter,
  buildSearchFilter,
  buildNsfwFilter,
  buildArrayFilter,
} from './query-builders'

describe('query-builders', () => {
  describe('buildShadowBanFilter', () => {
    it('should return undefined for moderators and above', () => {
      expect(buildShadowBanFilter(Role.MODERATOR)).toBeUndefined()
      expect(buildShadowBanFilter(Role.ADMIN)).toBeUndefined()
      expect(buildShadowBanFilter(Role.SUPER_ADMIN)).toBeUndefined()
    })

    it('should return shadow ban filter for regular users', () => {
      const filter = buildShadowBanFilter(Role.USER)
      expect(filter).toEqual({
        userBans: {
          none: {
            isActive: true,
            OR: [{ expiresAt: null }, { expiresAt: { gt: expect.any(Date) } }],
          },
        },
      })
    })

    it('should allow regular users to see their own content', () => {
      const filter = buildShadowBanFilter(Role.USER, 'user123')
      expect(filter).toEqual({
        OR: [
          { id: 'user123' },
          {
            userBans: {
              none: {
                isActive: true,
                OR: [{ expiresAt: null }, { expiresAt: { gt: expect.any(Date) } }],
              },
            },
          },
        ],
      })
    })

    it('should return shadow ban filter for unauthenticated users', () => {
      vi.useFakeTimers({ now: new Date('2026-01-01T00:00:00Z') })
      try {
        expect(buildShadowBanFilter(null)).toEqual(buildShadowBanFilter(Role.USER))
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('buildApprovalStatusFilter', () => {
    it('should return undefined for admins without specific status', () => {
      expect(buildApprovalStatusFilter(Role.ADMIN)).toBeUndefined()
    })

    it('should return requested status for admins', () => {
      expect(buildApprovalStatusFilter(Role.ADMIN, null, ApprovalStatus.PENDING)).toEqual({
        status: ApprovalStatus.PENDING,
      })
    })

    it('limits a non-moderator asking for pending reports to their own', () => {
      expect(buildApprovalStatusFilter(Role.USER, 'user123', ApprovalStatus.PENDING)).toEqual({
        status: ApprovalStatus.PENDING,
        authorId: 'user123',
      })
    })

    it('limits a non-moderator asking for rejected reports to their own', () => {
      expect(buildApprovalStatusFilter(Role.USER, 'user123', ApprovalStatus.REJECTED)).toEqual({
        status: ApprovalStatus.REJECTED,
        authorId: 'user123',
      })
    })

    it('matches nothing when a signed-out viewer asks for pending or rejected reports', () => {
      for (const status of [ApprovalStatus.PENDING, ApprovalStatus.REJECTED]) {
        expect(buildApprovalStatusFilter(null, null, status)).toEqual({
          status,
          authorId: { in: [] },
        })
      }
    })

    it('should return approved + own pending for authenticated users', () => {
      expect(buildApprovalStatusFilter(Role.USER, 'user123')).toEqual({
        OR: [
          { status: ApprovalStatus.APPROVED },
          { status: ApprovalStatus.PENDING, authorId: 'user123' },
        ],
      })
    })

    it('should return only approved for public users', () => {
      expect(buildApprovalStatusFilter(null, null)).toEqual({
        status: ApprovalStatus.APPROVED,
      })
    })
  })

  describe('buildSearchFilter', () => {
    it('should return undefined for empty search', () => {
      expect(buildSearchFilter('', ['title'])).toBeUndefined()
      expect(buildSearchFilter(null, ['title'])).toBeUndefined()
      expect(buildSearchFilter('   ', ['title'])).toBeUndefined()
    })

    it('should build simple search for single word', () => {
      const filter = buildSearchFilter('test', ['title', 'description'])
      expect(filter).toEqual([
        { title: { contains: 'test', mode: 'insensitive' } },
        { description: { contains: 'test', mode: 'insensitive' } },
      ])
    })

    it('should build multi-word search with AND conditions', () => {
      const filter = buildSearchFilter('hello world', ['title'])
      expect(filter).toEqual([
        {
          AND: [
            { title: { contains: 'hello', mode: 'insensitive' } },
            { title: { contains: 'world', mode: 'insensitive' } },
          ],
        },
      ])
    })

    it('should handle nested fields', () => {
      const filter = buildSearchFilter('john', ['user.name', 'author.email'])
      expect(filter).toEqual([
        { user: { name: { contains: 'john', mode: 'insensitive' } } },
        { author: { email: { contains: 'john', mode: 'insensitive' } } },
      ])
    })

    it('should filter out short words in multi-word search', () => {
      const filter = buildSearchFilter('a test of search', ['title'])
      expect(filter).toEqual([
        {
          AND: [
            { title: { contains: 'test', mode: 'insensitive' } },
            { title: { contains: 'of', mode: 'insensitive' } },
            { title: { contains: 'search', mode: 'insensitive' } },
          ],
        },
      ])
    })
  })

  describe('buildNsfwFilter', () => {
    it('should return filter when showNsfw is false', () => {
      expect(buildNsfwFilter(false)).toEqual({ isErotic: false })
    })

    it('should return filter by default', () => {
      expect(buildNsfwFilter()).toEqual({ isErotic: false })
    })

    it('should return filter when showNsfw is null', () => {
      expect(buildNsfwFilter(null)).toEqual({ isErotic: false })
    })

    it('should return undefined when showNsfw is true', () => {
      expect(buildNsfwFilter(true)).toBeUndefined()
    })

    it('should support custom field names', () => {
      expect(buildNsfwFilter(false, 'isAdult')).toEqual({ isAdult: false })
    })
  })

  describe('buildArrayFilter', () => {
    it('should return undefined for empty arrays', () => {
      expect(buildArrayFilter([], 'id')).toBeUndefined()
      expect(buildArrayFilter(null, 'id')).toBeUndefined()
    })

    it('should build IN filter for arrays', () => {
      const ids = ['1', '2', '3']
      expect(buildArrayFilter(ids, 'id')).toEqual({
        id: { in: ids },
      })
    })
  })
})
