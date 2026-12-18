import { z } from 'zod'

export const IGDBImageSchema = z.object({
  id: z.number(),
  height: z.number(),
  width: z.number(),
  image_id: z.string(),
  url: z.string(),
})

export const IGDBPlatformSchema = z.object({
  id: z.number(),
  name: z.string(),
  abbreviation: z.string().optional(),
  category: z.number().optional(),
})

export const IGDBNamedResourceSchema = z.object({
  id: z.number(),
  name: z.string(),
})

export const IGDBGameSchema = z.object({
  id: z.number(),
  name: z.string(),
  summary: z.string().optional(),
  storyline: z.string().optional(),
  first_release_date: z.number().optional(),
  category: z.number().optional(),
  cover: IGDBImageSchema.optional(),
  artworks: z.array(IGDBImageSchema).optional(),
  screenshots: z.array(IGDBImageSchema).optional(),
  platforms: z.array(IGDBPlatformSchema).optional(),
  genres: z.array(IGDBNamedResourceSchema).optional(),
  themes: z.array(IGDBNamedResourceSchema).optional(),
})

export type IGDBPlatform = z.infer<typeof IGDBPlatformSchema>
export type IGDBGame = z.infer<typeof IGDBGameSchema>

export interface IGDBSearchResponse {
  games: IGDBGame[]
  count: number
}

export interface GameImageOption {
  url: string
  type: 'cover' | 'artwork' | 'screenshot' | 'banner'
  width?: number
  height?: number
}

export enum IGDBGameCategory {
  MAIN_GAME = 0,
  DLC_ADDON = 1,
  EXPANSION = 2,
  BUNDLE = 3,
  STANDALONE_EXPANSION = 4,
  MOD = 5,
  EPISODE = 6,
  SEASON = 7,
  REMAKE = 8,
  REMASTER = 9,
  EXPANDED_GAME = 10,
  PORT = 11,
  FORK = 12,
  PACK = 13,
  UPDATE = 14,
}

// Theme IDs that indicate adult/NSFW content
export const IGDB_ADULT_THEME_IDS = [42] // 42 is the "Erotic" theme in IGDB

export enum IGDBPlatformCategory {
  CONSOLE = 1,
  ARCADE = 2,
  PLATFORM = 3,
  OPERATING_SYSTEM = 4,
  PORTABLE_CONSOLE = 5,
  COMPUTER = 6,
}
