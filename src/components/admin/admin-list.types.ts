/** The part of a query that a list needs for its loading and error states. */
export interface AdminListQuery {
  isFetching: boolean
  isPlaceholderData: boolean
  error: { message: string } | null
  refetch: () => Promise<unknown>
}

export interface AdminPagination {
  total: number
  pages: number
  page: number
  limit: number
}
