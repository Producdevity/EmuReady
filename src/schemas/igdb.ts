import * as z from 'zod'
import { IGDBGameSchema } from '@/types/igdb'

export const SearchGamesSchema = z.object({
  query: z.string().min(1, 'Search query is required'),
  platformId: z.number().nullable().optional(),
  limit: z.number().int().min(1).max(50).default(20),
  includeAllCategories: z.boolean().optional().default(false),
})

export const GetGameByIdSchema = z.object({
  gameId: z.number(),
})

export const GetGameImagesSchema = z.object({
  gameId: z.number(),
})

export const SearchPlatformsSchema = z.object({
  query: z.string().min(1, 'Search query is required'),
  category: z.number().optional(),
})

const IgdbGameOutputSchema = IGDBGameSchema.pick({
  id: true,
  name: true,
  summary: true,
  storyline: true,
  platforms: true,
  genres: true,
  themes: true,
  cover: true,
  artworks: true,
  screenshots: true,
}).extend({
  releaseDate: z.date().nullable(),
  imageUrl: z.string().nullable(),
  boxartUrl: z.string().nullable(),
  bannerUrl: z.string().nullable(),
  isErotic: z.boolean(),
})

export const IgdbSearchGamesOutputSchema = z.object({
  games: z.array(IgdbGameOutputSchema),
  count: z.number(),
})

export const IgdbGameByIdOutputSchema = IgdbGameOutputSchema.nullable()
