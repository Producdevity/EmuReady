import * as z from 'zod'
import { ListingType, SortDirectionSchema } from '@/schemas/common'
import { refinePaginationOffset } from '@/schemas/pagination'

const VoteTypeFilter = z.enum(['all', 'up', 'down'])
const ListingTypeFilter = z.enum(['all', ...ListingType.options])
export const VoteSortField = z.enum(['createdAt', 'value', 'listingTitle'])
export type VoteSortField = z.output<typeof VoteSortField>

export const GetUserVotesSchema = z
  .object({
    userId: z.uuid(),
    page: z.number().int().min(1).default(1),
    limit: z.number().int().min(1).max(100).default(50),
    search: z.string().optional(),
    voteType: VoteTypeFilter.default('all'),
    listingType: ListingTypeFilter.default('all'),
    sortField: VoteSortField.default('createdAt'),
    sortDirection: SortDirectionSchema.default('desc'),
    includeNullified: z.boolean().default(false),
  })
  .superRefine(refinePaginationOffset)

export const GetVotesOnAuthorListingsSchema = z
  .object({
    authorId: z.uuid(),
    voterId: z.uuid().optional(),
    page: z.number().int().min(1).default(1),
    limit: z.number().int().min(1).max(100).default(50),
  })
  .superRefine(refinePaginationOffset)

export const GetVotePatternAnalysisSchema = z.object({
  userId: z.uuid(),
})

export const NullifyUserVotesSchema = z.object({
  userId: z.uuid(),
  reason: z.string().min(1).max(500),
  includeCommentVotes: z.boolean().default(true),
})

export const RestoreUserVotesSchema = z.object({
  userId: z.uuid(),
  reason: z.string().min(1).max(500),
})

export type GetUserVotesInput = z.infer<typeof GetUserVotesSchema>
export type GetVotesOnAuthorListingsInput = z.infer<typeof GetVotesOnAuthorListingsSchema>
