import { z } from 'zod'
import { Prisma } from '@orm'

export const MAX_INT32 = 2_147_483_647

export const SignedInt32Schema = z.number().int().min(-2_147_483_648).max(MAX_INT32)

export const SortDirectionSchema = z.enum(Prisma.SortOrder)

export const MutationSuccessSchema = z.object({
  success: z.literal(true),
})
export const EntityIdOutputSchema = z.object({ id: z.string() })
export const NumericEntityIdOutputSchema = z.object({ id: z.number().int() })

export type MutationSuccess = z.output<typeof MutationSuccessSchema>

export function createMutationSuccess(): MutationSuccess {
  return { success: true }
}

export const AdminTableParamsSchema = z.object({
  search: z.string().default(''),
  page: z.number().int().positive().default(1),
  sortField: z.string().nullable().default(null),
  sortDirection: SortDirectionSchema.nullable().default(null),
})

export const JsonValueSchema: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(JsonValueSchema),
    z.record(z.string(), JsonValueSchema),
  ]),
)

// Matches USER_PUBLIC_IDENTITY_SELECT: the only user fields a public response may carry.
export const PublicAuthorSchema = z.object({
  id: z.uuid(),
  name: z.string().nullable(),
  profileImage: z.string().nullable(),
})

export const ColumnVisibilitySchema = z.array(z.string())

export const FilterValueSchema = z.object({
  value: z.string(),
  label: z.string(),
})

export type FilterValue = z.output<typeof FilterValueSchema>

export const ListingType = z.enum(['handheld', 'pc'])
export type ListingType = z.output<typeof ListingType>

export const Severity = z.enum(['low', 'medium', 'high'])
export type Severity = z.output<typeof Severity>
