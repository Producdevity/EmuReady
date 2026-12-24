interface TGDBBaseApiResponse {
  code: number
  status: string
  remaining_monthly_allowance: number
  extra_allowance: number
}

interface TGDBPaginatedApiResponse extends TGDBBaseApiResponse {
  pages: {
    previous: string
    current: string
    next: string
  }
}

interface TGDBPlatform {
  id: number
  name: string
  alias: string
  icon?: string
  console?: string
  controller?: string
  developer?: string
  overview?: string
}

interface TGDBGame {
  id: number
  game_title: string
  release_date?: string
  platform?: number
  players?: number
  overview?: string
  last_updated?: string
  rating?: string
  coop?: string
  youtube?: string
  os?: string
  processor?: string
  ram?: string
  hdd?: string
  video?: string
  sound?: string
  developers?: number[]
  genres?: number[]
  publishers?: number[]
  alternates?: string[]
}

interface TGDBGameImage {
  id: number
  type: string
  side?: string
  filename: string
  resolution?: string
}

interface TGDBImageBaseUrlMeta {
  original: string
  small: string
  thumb: string
  cropped_center_thumb: string
  medium: string
  large: string
}

export interface TGDBGamesByNameResponse extends TGDBPaginatedApiResponse {
  data: {
    count: number
    games: TGDBGame[]
  }
  include?: {
    boxart?: {
      base_url: TGDBImageBaseUrlMeta
      data: Record<string, TGDBGameImage[]>
    }
    platform?: {
      data: Record<string, TGDBPlatform>
    }
  }
}

export interface TGDBGamesImagesResponse extends TGDBPaginatedApiResponse {
  data: {
    count: number
    base_url: TGDBImageBaseUrlMeta
    images: Record<string, TGDBGameImage[]>
  }
}

export interface TGDBPlatformsResponse extends TGDBBaseApiResponse {
  data: {
    count: number
    platforms: Record<string, TGDBPlatform>
  }
}

// TGDB pagination URLs carry our API key.
export type TGDBGamesByName = Pick<TGDBGamesByNameResponse, 'data' | 'include'>
export type TGDBGamesImages = Pick<TGDBGamesImagesResponse, 'data'>
export type TGDBPlatforms = Pick<TGDBPlatformsResponse, 'data'>

export const TGDB_GAME_IMAGE_TYPES = [
  'boxart',
  'fanart',
  'banner',
  'screenshot',
  'clearlogo',
  'titlescreen',
] as const
export type TGDBGameImageType = (typeof TGDB_GAME_IMAGE_TYPES)[number]

export interface GameImageOption {
  id: string
  url: string
  type: TGDBGameImageType
  source: 'tgdb' | 'custom'
  gameId: number
  gameName: string
  width?: number
  height?: number
}
