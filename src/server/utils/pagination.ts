import { PAGINATION } from '@/data/constants'
import { toArray } from '@/utils/array'
import type { PaginatedResponse, PaginationInput, PaginationResult } from '@/schemas/pagination'
import type { SortDirection } from '@/types/api'

export interface ResolvedPagination {
  limit: number
  offset: number
  page: number
}

export function calculateOffset(
  input: { page?: number | null; offset?: number | null },
  limit: number,
): number {
  const { page, offset = 0 } = input
  return page ? (page - 1) * limit : (offset ?? 0)
}

export function resolvePagination(
  input: PaginationInput | undefined,
  defaultLimit = PAGINATION.DEFAULT_LIMIT,
): ResolvedPagination {
  const limit = input?.limit ?? defaultLimit
  const offset = calculateOffset({ page: input?.page, offset: input?.offset ?? 0 }, limit)

  return {
    limit,
    offset,
    page: input?.page ?? Math.floor(offset / limit) + 1,
  }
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
  return paginate({ total, page: pagination.page, limit: pagination.limit })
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

  // Apply primary sort if valid
  if (sortField && sortDirection) {
    const sortFn = sortConfig[sortField]
    if (sortFn) {
      const sortResult = sortFn(sortDirection)
      orderBy.push(...toArray(sortResult))
    }
  }

  // Apply default ordering when appropriate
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

  // Apply default if no primary sort exists
  if (orderBy.length === 0) return true

  // Apply as secondary sort unless already sorting by createdAt
  return sortField !== 'createdAt'
}

export function buildSearchConditions<T = unknown>(
  searchTerm: string,
  fields: ((term: string) => T)[],
): T[] {
  return fields.map((fieldConfig) => fieldConfig(searchTerm))
}

export function contains(field: string, value: string): unknown {
  const parts = field.split('.')

  let condition: Record<string, unknown> = {
    contains: value,
    mode: 'insensitive',
  }

  // Build nested condition from right to left
  for (let i = parts.length - 1; i >= 0; i--) {
    condition = { [parts[i]]: condition }
  }

  return condition
}
