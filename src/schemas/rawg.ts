import * as z from 'zod'
import { refinePaginationOffset } from '@/schemas/pagination'

export const SearchGameImagesSchema = z.object({
  query: z.string().min(2),
  includeScreenshots: z.boolean().optional().default(false),
})

export const SearchGamesSchema = z
  .object({
    query: z.string().min(1, 'Search query is required'),
    page: z.number().int().min(1).default(1),
    pageSize: z.number().int().min(1).max(20).default(10),
  })
  .superRefine((input, context) =>
    refinePaginationOffset({ page: input.page, limit: input.pageSize }, context),
  )

export const GetGameImagesSchema = z.object({
  gameId: z.number().positive(),
  gameName: z.string(),
})

const RawgGameImageOptionSchema = z.object({
  id: z.string(),
  url: z.string(),
  type: z.enum(['background', 'screenshot']),
  source: z.enum(['rawg', 'custom']),
  gameId: z.number(),
  gameName: z.string(),
  width: z.number().optional(),
  height: z.number().optional(),
})

const RawgNamedSchema = z.object({ id: z.number(), name: z.string(), slug: z.string() })

const RawgGameSchema = z.object({
  id: z.number(),
  name: z.string(),
  slug: z.string(),
  background_image: z.string().nullable(),
  released: z.string().nullable(),
  rating: z.number(),
  ratings_count: z.number(),
  genres: z.array(RawgNamedSchema),
  platforms: z.array(z.object({ platform: RawgNamedSchema })).nullable(),
})

export const RawgGameImagesOutputSchema = z.array(RawgGameImageOptionSchema)

export const RawgGameImagesByGameOutputSchema = z.record(z.string(), RawgGameImagesOutputSchema)

export const RawgSearchGamesOutputSchema = z.object({
  count: z.number(),
  results: z.array(RawgGameSchema),
})
