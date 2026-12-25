import * as z from 'zod'
import { PAGINATION } from '@/data/constants'
import {
  BookmarkFiltersSchema,
  refineBookmarkMemoryRange,
} from '@/features/bookmarks/shared/bookmark-filters.schemas'
import { ListingType } from '@/schemas/common'
import { refinePaginationOffset } from '@/schemas/pagination'

export const GetReportBookmarksSchema = z
  .object({
    userId: z.uuid(),
    page: z.number().int().min(1).default(1),
    limit: z.number().int().min(1).max(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
    search: z.string().max(100).optional(),
  })
  .extend(BookmarkFiltersSchema.shape)
  .superRefine(refineBookmarkMemoryRange)
  .superRefine(refinePaginationOffset)

export const BookmarkedReportSchema = z.object({ reportType: ListingType, reportId: z.uuid() })

export const GetBulkBookmarkStatusesSchema = z.object({
  reportType: ListingType,
  reportIds: z.array(z.uuid()).min(1).max(50),
})

export const GetBookmarkCountsSchema = z.object({
  userId: z.uuid(),
})
