import { type FoundImage } from '@/components/games/images/game-image'
import { type TgdbGame, type TgdbSearchGamesOutput } from '@/schemas/tgdb'
import { type RouterOutput } from '@/types/trpc'

type IgdbGame = RouterOutput['igdb']['searchGames']['games'][number]

/** A game on IGDB or TheGamesDB, as this page shows and adds it. */
export interface FoundGame {
  id: number
  title: string
  year: number | null
  platforms: string[]
  genres: string[]
  players: number | null
  rating: string | null
  description: string | null
  coverUrl: string | null
  boxartUrl: string | null
  bannerUrl: string | null
  coverChoices: FoundImage[]
  isErotic: boolean
}

/** IGDB links its smallest size, which is too coarse for a cover. */
function getCoverSizeUrl(image: { url: string }) {
  return image.url.replace('/t_thumb/', '/t_screenshot_med/')
}

export function fromIgdb(game: IgdbGame): FoundGame {
  const cover = game.boxartUrl ? [{ url: game.boxartUrl, label: 'Cover' }] : []
  const artworks = game.artworks?.map((image, index) => ({
    url: getCoverSizeUrl(image),
    label: `Artwork ${index + 1}`,
  }))
  const screens = game.screenshots?.map((image, index) => ({
    url: getCoverSizeUrl(image),
    label: `Screen ${index + 1}`,
  }))

  return {
    id: game.id,
    title: game.name,
    year: game.releaseDate?.getFullYear() ?? null,
    platforms: game.platforms?.map((platform) => platform.name) ?? [],
    genres: game.genres?.map((genre) => genre.name) ?? [],
    players: null,
    rating: null,
    description: game.summary || game.storyline || null,
    coverUrl: game.imageUrl,
    boxartUrl: game.boxartUrl,
    bannerUrl: game.bannerUrl,
    coverChoices: [...cover, ...(artworks ?? []), ...(screens ?? [])],
    isErotic: game.isErotic,
  }
}

const ADULT_RATINGS = ['AO', 'ADULT', '18']

function isAdultRating(rating: string) {
  return ADULT_RATINGS.some((mark) => rating.toUpperCase().includes(mark))
}

export function fromTgdb(game: TgdbGame, include: TgdbSearchGamesOutput['include']): FoundGame {
  const folder = include?.boxart?.base_url.thumb.replace(/\/$/, '')
  const coverChoices = folder
    ? (include?.boxart?.data[game.id] ?? []).map((image, index) => ({
        url: `${folder}/${image.filename}`,
        label:
          image.side === 'back' ? 'Back' : image.side === 'front' ? 'Front' : `Image ${index + 1}`,
      }))
    : []
  const coverUrl = coverChoices[0]?.url ?? null
  const platform = game.platform ? include?.platform?.data[game.platform]?.name : undefined

  return {
    id: game.id,
    title: game.game_title,
    year: game.release_date ? Number(game.release_date.slice(0, 4)) || null : null,
    platforms: platform ? [platform] : [],
    genres: [],
    players: game.players ?? null,
    rating: game.rating || null,
    description: game.overview || null,
    coverUrl,
    boxartUrl: coverUrl,
    bannerUrl: null,
    coverChoices,
    isErotic: Boolean(game.rating && isAdultRating(game.rating)),
  }
}

const LISTED_PLATFORMS = 2

export function getShortDetails(game: FoundGame): string {
  const more = game.platforms.length - LISTED_PLATFORMS
  return [
    game.year,
    ...game.platforms.slice(0, LISTED_PLATFORMS),
    more > 0 && `${more} more ${more === 1 ? 'system' : 'systems'}`,
    ...game.genres,
  ]
    .filter(Boolean)
    .join(', ')
}

export function getAllDetails(game: FoundGame): string {
  return [
    game.year,
    ...game.platforms,
    ...game.genres,
    game.players && `${game.players} ${game.players === 1 ? 'player' : 'players'}`,
    game.rating && `rated ${game.rating}`,
  ]
    .filter(Boolean)
    .join(', ')
}
