import { z } from 'zod'
import { PAGINATION, CHAR_LIMITS } from '@/data/constants'
import { SortDirectionSchema } from '@/schemas/common'
import { refinePaginationOffset } from '@/schemas/pagination'
import { Role } from '@orm'

export const UserSortField = z.enum([
  'name',
  'email',
  'role',
  'createdAt',
  'listingsCount',
  'votesCount',
  'commentsCount',
  'trustScore',
  'followersCount',
  'followingCount',
])
export const GetAllUsersSchema = z
  .object({
    search: z.string().nullable().optional(),
    sortField: UserSortField.nullable().optional(),
    sortDirection: SortDirectionSchema.nullable().optional(),
    page: z.number().int().safe().min(1).default(1),
    limit: z.number().int().min(1).max(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
  })
  .superRefine(refinePaginationOffset)
  .optional()

export const GetUserByIdSchema = z
  .object({
    userId: z.string().uuid(),
    // Pagination for listings
    listingsPage: z.number().int().safe().min(1).default(1),
    listingsLimit: z.number().int().min(1).max(50).default(12),
    listingsSearch: z.string().optional(),
    listingsDevice: z.string().optional(),
    listingsEmulator: z.string().optional(),
    // Pagination for PC listings
    pcListingsPage: z.number().int().safe().min(1).default(1),
    pcListingsLimit: z.number().int().min(1).max(50).default(12),
    pcListingsSearch: z.string().optional(),
    // Pagination for votes
    votesPage: z.number().int().safe().min(1).default(1),
    votesLimit: z.number().int().min(1).max(50).default(12),
    votesSearch: z.string().optional(),
    // Pagination for trust actions
    trustActionsPage: z.number().int().safe().min(1).default(1),
    trustActionsLimit: z.number().int().min(1).max(50).default(10),
  })
  .superRefine((input, context) => {
    refinePaginationOffset({ page: input.listingsPage, limit: input.listingsLimit }, context, [
      'listingsPage',
    ])
    refinePaginationOffset({ page: input.pcListingsPage, limit: input.pcListingsLimit }, context, [
      'pcListingsPage',
    ])
    refinePaginationOffset({ page: input.votesPage, limit: input.votesLimit }, context, [
      'votesPage',
    ])
    refinePaginationOffset(
      { page: input.trustActionsPage, limit: input.trustActionsLimit },
      context,
      ['trustActionsPage'],
    )
  })

export const GetUserReportsProfileSchema = GetUserByIdSchema.innerType()
  .pick({
    userId: true,
    listingsPage: true,
    listingsLimit: true,
    pcListingsPage: true,
    pcListingsLimit: true,
  })
  .superRefine((input, context) => {
    refinePaginationOffset({ page: input.listingsPage, limit: input.listingsLimit }, context, [
      'listingsPage',
    ])
    refinePaginationOffset({ page: input.pcListingsPage, limit: input.pcListingsLimit }, context, [
      'pcListingsPage',
    ])
  })

export const UpdateUserSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  profileImage: z.string().url().optional(),
  bio: z.string().max(CHAR_LIMITS.DESCRIPTION).optional(),
})

export const UpdateUserRoleSchema = z.object({
  userId: z.string().uuid(),
  role: z.nativeEnum(Role),
})

export const DeleteUserSchema = z.object({
  userId: z.string().uuid(),
})

export const SearchUsersSchema = z.object({
  query: z.string().optional(),
  limit: z.number().int().min(1).max(50).default(20),
  minRole: z.nativeEnum(Role).optional(),
})

export const GetUserSocialOverviewSchema = z.object({
  userId: z.string().uuid(),
})

export const AdminGetSocialListSchema = z
  .object({
    userId: z.string().uuid(),
    section: z.enum(['followers', 'following', 'friends', 'blocked']),
    search: z.string().optional(),
    page: z.number().int().safe().min(1).default(1),
    limit: z.number().int().min(1).max(50).default(10),
  })
  .superRefine(refinePaginationOffset)

export const IsVerifiedDeveloperSchema = z.object({
  emulatorId: z.string().uuid(),
})

export const GetTopContributorsSummarySchema = z.object({
  limit: z.number().int().min(1).max(20).default(5),
})
