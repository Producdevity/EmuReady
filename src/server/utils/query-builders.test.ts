import { describe, it, expect, vi } from 'vitest'
import { Role } from '@orm/client'
import {
  buildShadowBanFilter,
  buildSearchFilter,
  escapeLikePattern,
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

  describe('escapeLikePattern', () => {
    it('escapes LIKE wildcards and the escape character', () => {
      expect(escapeLikePattern('50%_off\\')).toBe('50\\%\\_off\\\\')
      expect(escapeLikePattern('mario')).toBe('mario')
    })

    it('makes search terms match literally', () => {
      expect(buildSearchFilter('john_doe', ['name'])).toEqual([
        { name: { contains: 'john\\_doe', mode: 'insensitive' } },
      ])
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

    it('asks for every word of the search except single letters', () => {
      const filter = buildSearchFilter('a god of war', ['title'])
      expect(filter).toEqual([
        {
          AND: [
            { title: { contains: 'god', mode: 'insensitive' } },
            { title: { contains: 'of', mode: 'insensitive' } },
            { title: { contains: 'war', mode: 'insensitive' } },
          ],
        },
      ])
    })

    it('searches a field of a relation', () => {
      expect(buildSearchFilter('john', ['user.name'])).toEqual([
        { user: { name: { contains: 'john', mode: 'insensitive' } } },
      ])
    })
  })

  it('filters by a list only when it has values', () => {
    expect(buildArrayFilter([], 'id')).toBeUndefined()
    expect(buildArrayFilter(null, 'id')).toBeUndefined()
    expect(buildArrayFilter(['1', '2'], 'id')).toEqual({ id: { in: ['1', '2'] } })
  })
})
