import * as z from 'zod'
import { PaginationResultSchema } from '@/schemas/pagination'
import { Role } from '@orm'

const blockedUser = z.object({
  id: z.uuid(),
  name: z.string().nullable(),
  profileImage: z.string().nullable(),
  role: z.enum(Role),
  trustScore: z.number(),
})

// `receiver` is the field name of the original BLOCKED relationship payload; web and mobile read it.
export const BlockedUsersOutputSchema = z.object({
  items: z.array(
    z.object({
      id: z.uuid(),
      createdAt: z.date(),
      receiver: blockedUser,
    }),
  ),
  pagination: PaginationResultSchema,
})
