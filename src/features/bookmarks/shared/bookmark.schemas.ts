import { z } from 'zod'
import { PAGINATION } from '@/data/constants'
import {
  BookmarkFiltersSchema,
  refineBookmarkMemoryRange,
} from '@/features/bookmarks/shared/bookmark-filters.schemas'
import { refinePaginationOffset } from '@/schemas/pagination'

const listingIdSchema = z.object({
  listingId: z.uuid(),
})

const pcListingIdSchema = z.object({
  pcListingId: z.uuid(),
})

const bookmarkListSchema = z
  .object({
    userId: z.uuid(),
    page: z.number().int().safe().min(1).default(1),
    limit: z.number().int().min(1).max(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
    search: z.string().max(100).optional(),
  })
  .extend(BookmarkFiltersSchema.shape)
  .superRefine(refineBookmarkMemoryRange)
  .superRefine(refinePaginationOffset)

export const BookmarkListingSchema = listingIdSchema
export const UnbookmarkListingSchema = listingIdSchema
export const IsListingBookmarkedSchema = listingIdSchema

export const GetBulkListingBookmarkStatusesSchema = z.object({
  listingIds: z.array(z.uuid()).min(1).max(50),
})

export const GetListingBookmarksSchema = bookmarkListSchema

export const BookmarkPcListingSchema = pcListingIdSchema
export const UnbookmarkPcListingSchema = pcListingIdSchema
export const IsPcListingBookmarkedSchema = pcListingIdSchema

export const GetBulkPcListingBookmarkStatusesSchema = z.object({
  pcListingIds: z.array(z.uuid()).min(1).max(50),
})

export const GetPcListingBookmarksSchema = bookmarkListSchema

export const GetBookmarkCountsSchema = z.object({
  userId: z.uuid(),
})
