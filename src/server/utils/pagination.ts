import {
  getPaginationOffset,
  type PageRequest,
  type PaginatedResponse,
  type PaginationResult,
} from '@/schemas/pagination'
import { toArray } from '@/utils/array'
import type { SortDirection } from '@/types/api'

export interface ResolvedPagination {
  page: number
  skip: number
  take: number
}

export function resolvePagination(input: PageRequest): ResolvedPagination {
  const take = input.limit
  const skip = getPaginationOffset(input)

  return { page: input.page ?? Math.floor(skip / take) + 1, skip, take }
}

interface PaginateParams {
  total: number
  page: number
  limit: number
}
export function paginate(params: PaginateParams): PaginationResult {
  return paginationResult(params.total, resolvePagination(params))
}

export function paginationResult(total: number, pagination: ResolvedPagination): PaginationResult {
  const { page, skip: offset, take: limit } = pagination
  return {
    total,
    page,
    limit,
    pages: Math.ceil(total / limit),
    offset,
    hasNextPage: offset + limit < total,
    hasPreviousPage: offset > 0,
  }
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
