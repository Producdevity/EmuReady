import * as z from 'zod'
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
export type UserSortField = z.output<typeof UserSortField>
export const GetAllUsersSchema = z
  .object({
    /** Part of a name or an email, or a whole user ID. */
    search: z.string().nullable().optional(),
    role: z.enum(Role).optional(),
    isBanned: z.boolean().optional(),
    sortField: UserSortField.nullable().optional(),
    sortDirection: SortDirectionSchema.nullable().optional(),
    page: z.number().int().min(1).default(1),
    limit: z.number().int().min(1).max(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
  })
  .superRefine(refinePaginationOffset)
  .prefault({})

const UserByIdBaseSchema = z.object({
  userId: z.uuid(),
  listingsPage: z.number().int().min(1).default(1),
  listingsLimit: z.number().int().min(1).max(50).default(12),
  listingsSearch: z.string().optional(),
  listingsDevice: z.string().optional(),
  listingsEmulator: z.string().optional(),
  listingsSystem: z.uuid().optional(),
  /** The rank of a performance rating. */
  listingsRating: z.number().int().optional(),
  pcListingsPage: z.number().int().min(1).default(1),
  pcListingsLimit: z.number().int().min(1).max(50).default(12),
  pcListingsSearch: z.string().optional(),
  votesPage: z.number().int().min(1).default(1),
  votesLimit: z.number().int().min(1).max(50).default(12),
  votesSearch: z.string().optional(),
  trustActionsPage: z.number().int().min(1).default(1),
  trustActionsLimit: z.number().int().min(1).max(50).default(10),
})

export const GetUserByIdSchema = UserByIdBaseSchema.superRefine((input, context) => {
  refinePaginationOffset({ page: input.listingsPage, limit: input.listingsLimit }, context, [
    'listingsPage',
  ])
  refinePaginationOffset({ page: input.pcListingsPage, limit: input.pcListingsLimit }, context, [
    'pcListingsPage',
  ])
  refinePaginationOffset({ page: input.votesPage, limit: input.votesLimit }, context, ['votesPage'])
  refinePaginationOffset(
    { page: input.trustActionsPage, limit: input.trustActionsLimit },
    context,
    ['trustActionsPage'],
  )
})

export const GetUserReportsProfileSchema = UserByIdBaseSchema.pick({
  userId: true,
  listingsPage: true,
  listingsLimit: true,
  pcListingsPage: true,
  pcListingsLimit: true,
}).superRefine((input, context) => {
  refinePaginationOffset({ page: input.listingsPage, limit: input.listingsLimit }, context, [
    'listingsPage',
  ])
  refinePaginationOffset({ page: input.pcListingsPage, limit: input.pcListingsLimit }, context, [
    'pcListingsPage',
  ])
})

export const UpdateUserSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.email().optional(),
  profileImage: z.url().optional(),
  bio: z.string().max(CHAR_LIMITS.DESCRIPTION).optional(),
})

export const UpdateUserRoleSchema = z.object({
  userId: z.uuid(),
  role: z.enum(Role),
})

export const DeleteUserSchema = z.object({
  userId: z.uuid(),
})

export const SearchUsersSchema = z.object({
  query: z.string().optional(),
  limit: z.number().int().min(1).max(50).default(20),
  minRole: z.enum(Role).optional(),
})

export const GetUserSocialOverviewSchema = z.object({
  userId: z.uuid(),
})

export const AdminGetSocialListSchema = z
  .object({
    userId: z.uuid(),
    section: z.enum(['followers', 'following', 'friends', 'blocked']),
    search: z.string().optional(),
    page: z.number().int().min(1).default(1),
    limit: z.number().int().min(1).max(50).default(10),
  })
  .superRefine(refinePaginationOffset)

export const IsVerifiedDeveloperSchema = z.object({
  emulatorId: z.uuid(),
})

export const GetTopContributorsSummarySchema = z.object({
  limit: z.number().int().min(1).max(20).default(5),
})
