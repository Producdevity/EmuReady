import * as z from 'zod'
import { JsonValueSchema, SortDirectionSchema } from '@/schemas/common'

export const SystemSortField = z.enum(['name', 'key', 'gamesCount'])
export type SystemSortField = z.output<typeof SystemSortField>

export const GetSystemsSchema = z
  .object({
    search: z.string().nullable().optional(),
    sortField: SystemSortField.nullable().optional(),
    sortDirection: SortDirectionSchema.nullable().optional(),
  })
  .prefault({})

export const GetSystemByIdSchema = z.object({ id: z.uuid() })

export const CreateSystemSchema = z.object({
  name: z.string().min(1),
  key: z.string().nullable().optional(),
})

export const UpdateSystemSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  key: z.string().nullable().optional(),
})

export const DeleteSystemSchema = z.object({ id: z.uuid() })

const SystemSchema = z.object({
  id: z.string(),
  name: z.string(),
  key: z.string().nullable(),
  tgdbPlatformId: z.number().int().nullable(),
})

export const SystemsOutputSchema = z.array(
  SystemSchema.extend({ _count: z.object({ games: z.number().int() }) }),
)

export const SystemOutputSchema = SystemSchema.extend({
  games: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      normalizedTitle: z.string().nullable(),
      systemId: z.string(),
      imageUrl: z.string().nullable(),
      boxartUrl: z.string().nullable(),
      bannerUrl: z.string().nullable(),
      tgdbGameId: z.number().int().nullable(),
      metadata: JsonValueSchema,
      isErotic: z.boolean(),
      ageRating: z.string().nullable(),
      createdAt: z.date(),
    }),
  ),
  _count: z.object({ games: z.number().int() }),
})

export const SystemStatsOutputSchema = z.object({
  total: z.number().int(),
  withGames: z.number().int(),
  withoutGames: z.number().int(),
})

export const MobileSystemsOutputSchema = z.array(SystemSchema)

export type GetSystemsInput = z.output<typeof GetSystemsSchema>
export type CreateSystemInput = z.infer<typeof CreateSystemSchema>
export type UpdateSystemInput = z.infer<typeof UpdateSystemSchema>
