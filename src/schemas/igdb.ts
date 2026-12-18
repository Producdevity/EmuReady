import { z } from 'zod'

export const SearchGamesSchema = z.object({
  query: z.string().min(1, 'Search query is required'),
  platformId: z.number().nullable().optional(),
  limit: z.number().min(1).max(50).default(20),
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

const IgdbImageSchema = z.object({
  id: z.number(),
  game: z.number().optional(),
  height: z.number(),
  width: z.number(),
  image_id: z.string(),
  url: z.string(),
  checksum: z.string().optional(),
})

const IgdbCoverSchema = IgdbImageSchema.extend({ animated: z.boolean().optional() })

const IgdbNamedSchema = z.object({
  id: z.number(),
  name: z.string(),
  created_at: z.number().optional(),
  slug: z.string().optional(),
  updated_at: z.number().optional(),
  url: z.string().optional(),
})

const IgdbPlatformSchema = IgdbNamedSchema.extend({
  abbreviation: z.string().optional(),
  alternative_name: z.string().optional(),
  category: z.number().optional(),
  generation: z.number().optional(),
  platform_logo: z.number().optional(),
  summary: z.string().optional(),
  versions: z.array(z.number()).optional(),
  websites: z.array(z.number()).optional(),
})

const IgdbGameSchema = z.object({
  id: z.number(),
  name: z.string(),
  summary: z.string().optional(),
  storyline: z.string().optional(),
  releaseDate: z.date().nullable(),
  platforms: z.array(IgdbPlatformSchema).optional(),
  genres: z.array(IgdbNamedSchema).optional(),
  themes: z.array(IgdbNamedSchema).optional(),
  cover: IgdbCoverSchema.optional(),
  artworks: z.array(IgdbImageSchema).optional(),
  screenshots: z.array(IgdbImageSchema).optional(),
  imageUrl: z.string().nullable(),
  boxartUrl: z.string().nullable(),
  bannerUrl: z.string().nullable(),
  isErotic: z.boolean(),
})

export const IgdbSearchGamesOutputSchema = z.object({
  games: z.array(IgdbGameSchema),
  count: z.number(),
})

export const IgdbGameByIdOutputSchema = IgdbGameSchema.nullable()
