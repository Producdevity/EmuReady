import { z } from 'zod'
import { LOOKUP_PAGINATION, PAGINATION } from '@/data/constants'
import { SortDirectionSchema } from '@/schemas/common'
import { refinePaginationOffset } from '@/schemas/pagination'
import { Prisma } from '@orm'

export const VerifiedDeveloperSortField = z.enum(['verifiedAt', 'user.name', 'emulator.name'])

export const GetVerifiedDevelopersSchema = z
  .object({
    emulatorId: z.uuid().nullable().optional(),
    userId: z.uuid().nullable().optional(),
    limit: z
      .number()
      .int()
      .min(1)
      .max(PAGINATION.MAX_LIMIT)
      .default(LOOKUP_PAGINATION.DEFAULT_LIMIT),
    page: z.number().int().min(1).default(1),
    search: z.string().nullable().optional(),
    emulatorFilter: z.string().nullable().optional(),
    sortField: VerifiedDeveloperSortField.default('verifiedAt'),
    sortDirection: SortDirectionSchema.default(Prisma.SortOrder.desc),
  })
  .superRefine(refinePaginationOffset)
  .prefault({})

export const VerifyDeveloperSchema = z.object({
  userId: z.uuid(),
  emulatorId: z.uuid(),
  notes: z.string().nullable().optional(),
})

export const UpdateVerifiedDeveloperSchema = z.object({
  id: z.uuid(),
  emulatorId: z.uuid(),
  notes: z.string().nullable().optional(),
})

export const RemoveVerifiedDeveloperSchema = z.object({
  id: z.uuid(),
})

export const IsVerifiedDeveloperSchema = z.object({
  userId: z.uuid(),
  emulatorId: z.uuid(),
})

export const VerifiedDeveloperTotalsSchema = z.object({
  developers: z.number().int().min(0),
  /** Emulators with at least one verified developer. */
  emulators: z.number().int().min(0),
})
