import { describe, it, expect } from 'vitest'
import { paginate, buildOrderBy, resolvePagination, paginationResult } from './pagination'

type TestOrderBy = Record<string, unknown>

describe('pagination utilities', () => {
  describe('resolvePagination', () => {
    it('keeps an offset between page boundaries in the response', () => {
      expect(paginationResult(3, resolvePagination({ offset: 1, limit: 2 }))).toMatchObject({
        offset: 1,
        page: 1,
        hasNextPage: false,
        hasPreviousPage: true,
      })
    })

    it('resolves page-based pagination to database offset', () => {
      expect(resolvePagination({ page: 3, limit: 25 })).toEqual({
        page: 3,
        skip: 50,
        take: 25,
      })
    })

    it('resolves offset-based pagination back to the matching page', () => {
      expect(resolvePagination({ offset: 40, limit: 20 })).toEqual({
        page: 3,
        skip: 40,
        take: 20,
      })
    })
  })

  it.each([
    { total: 100, page: 1, pages: 10, offset: 0, hasNextPage: true, hasPreviousPage: false },
    { total: 100, page: 3, pages: 10, offset: 20, hasNextPage: true, hasPreviousPage: true },
    { total: 100, page: 10, pages: 10, offset: 90, hasNextPage: false, hasPreviousPage: true },
    { total: 101, page: 10, pages: 11, offset: 90, hasNextPage: true, hasPreviousPage: true },
    { total: 0, page: 1, pages: 0, offset: 0, hasNextPage: false, hasPreviousPage: false },
  ])('describes page $page of $total rows', ({ total, page, ...expected }) => {
    expect(paginate({ total, page, limit: 10 })).toEqual({ total, page, limit: 10, ...expected })
  })

  describe('buildOrderBy', () => {
    const sortConfig = {
      title: (dir: 'asc' | 'desc') => ({ title: dir }),
      'user.name': (dir: 'asc' | 'desc') => ({ user: { name: dir } }),
      device: (dir: 'asc' | 'desc') => [{ brand: { name: dir } }, { modelName: dir }],
    }

    it('should build orderBy from sort config', () => {
      expect(buildOrderBy<TestOrderBy>(sortConfig, 'title', 'asc')).toEqual([{ title: 'asc' }])

      expect(buildOrderBy<TestOrderBy>(sortConfig, 'user.name', 'desc')).toEqual([
        { user: { name: 'desc' } },
      ])

      expect(buildOrderBy<TestOrderBy>(sortConfig, 'device', 'asc')).toEqual([
        { brand: { name: 'asc' } },
        { modelName: 'asc' },
      ])
    })

    it.each([
      [undefined, undefined],
      [null, 'asc'],
      ['title', null],
      ['unknown', 'asc'],
    ] as const)('uses only the default order for field %s and direction %s', (field, direction) => {
      expect(
        buildOrderBy<TestOrderBy>(sortConfig, field, direction, { createdAt: 'desc' }),
      ).toEqual([{ createdAt: 'desc' }])
      expect(buildOrderBy<TestOrderBy>(sortConfig, field, direction)).toEqual([])
    })

    it('should add default as secondary sort when sorting by different field', () => {
      const defaultOrderBy = { createdAt: 'desc' }
      expect(buildOrderBy<TestOrderBy>(sortConfig, 'title', 'asc', defaultOrderBy)).toEqual([
        { title: 'asc' },
        { createdAt: 'desc' },
      ])
    })

    it('should not duplicate createdAt when already sorting by it', () => {
      const sortConfigWithCreatedAt = {
        ...sortConfig,
        createdAt: (dir: 'asc' | 'desc') => ({ createdAt: dir }),
      }
      const defaultOrderBy = { createdAt: 'desc' }

      expect(
        buildOrderBy<TestOrderBy>(sortConfigWithCreatedAt, 'createdAt', 'asc', defaultOrderBy),
      ).toEqual([{ createdAt: 'asc' }])
    })
  })
})
