export const ADD_GAME_METHODS = [
  { id: 'igdb', label: 'IGDB', href: '/games/new/search/v2' },
  { id: 'tgdb', label: 'TheGamesDB', href: '/games/new/search' },
  { id: 'manual', label: 'Fill in yourself', href: '/games/new' },
] as const

export type AddGameMethod = (typeof ADD_GAME_METHODS)[number]['id']

export type GameService = Exclude<AddGameMethod, 'manual'>

export const SERVICE_NAMES: Record<GameService, string> = { igdb: 'IGDB', tgdb: 'TheGamesDB' }
