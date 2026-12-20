import { PAGINATION } from '@/data/constants'
import { toArray } from '@/utils/array'
import type { PaginatedResponse, PaginationResult } from '@/schemas/pagination'
import type { SortDirection } from '@/types/api'

export interface ResolvedPagination {
  page: number
  skip: number
  take: number
}

export function calculateOffset(
  input: { page?: number | null; offset?: number | null },
  limit: number,
): number {
  const { page, offset = 0 } = input
  return page ? (page - 1) * limit : (offset ?? 0)
}

export function resolvePagination(
  input: { page?: number | null; offset?: number | null; limit?: number | null } | undefined,
  defaultLimit: number = PAGINATION.DEFAULT_LIMIT,
): ResolvedPagination {
  const take = input?.limit ?? defaultLimit
  const skip = calculateOffset({ page: input?.page, offset: input?.offset }, take)

  return { page: input?.page ?? Math.floor(skip / take) + 1, skip, take }
}

interface PaginateParams {
  total: number
  page: number
  limit: number
}
export function paginate(params: PaginateParams): PaginationResult {
  const offset = (params.page - 1) * params.limit
  const pages = Math.ceil(params.total / params.limit)

  return {
    total: params.total,
    page: params.page,
    limit: params.limit,
    pages,
    offset,
    hasNextPage: params.page < pages,
    hasPreviousPage: params.page > 1,
  }
}

export function paginationResult(total: number, pagination: ResolvedPagination): PaginationResult {
  return paginate({ total, page: pagination.page, limit: pagination.take })
}

export function paginatedResponse<T>(params: {
  items: T[]
  total: number
  page: number
  limit: number
}): PaginatedResponse<T> {
  const { items, total, page, limit } = params

  return {
    items,
    pagination: paginate({ total, page, limit }),
  }
}

export function buildOrderBy<T>(
  sortConfig: Record<string, (direction: SortDirection) => T | T[]>,
  sortField?: string | null,
  sortDirection?: SortDirection | null,
  defaultOrderBy?: T | T[],
): T[] {
  const orderBy: T[] = []

  if (sortField && sortDirection) {
    const sortFn = sortConfig[sortField]
    if (sortFn) {
      const sortResult = sortFn(sortDirection)
      orderBy.push(...toArray(sortResult))
    }
  }

  if (shouldApplyDefaultSort(orderBy, sortField, defaultOrderBy)) {
    orderBy.push(...toArray(defaultOrderBy))
  }

  return orderBy
}

function shouldApplyDefaultSort<T>(
  orderBy: T[],
  sortField?: string | null,
  defaultOrderBy?: T | T[],
): defaultOrderBy is NonNullable<T | T[]> {
  if (!defaultOrderBy) return false

  if (orderBy.length === 0) return true

  return sortField !== 'createdAt'
}

export function buildSearchConditions<T = unknown>(
  searchTerm: string,
  fields: ((term: string) => T)[],
): T[] {
  return fields.map((fieldConfig) => fieldConfig(searchTerm))
}
