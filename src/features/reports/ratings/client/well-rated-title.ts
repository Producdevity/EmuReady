import { type RouterOutput } from '@/types/trpc'

type WellRatedGames = RouterOutput['reportRatings']['wellRatedGames']

/** "Games that run well on AYN Odin 2", or on its chip or on most devices when that is the answer. */
export function wellRatedTitle(
  answer: Pick<WellRatedGames, 'hardwareName'> | undefined,
  systemName?: string,
): string {
  const games = systemName ? `${systemName} games` : 'Games'
  return `${games} that run well on ${answer?.hardwareName ?? 'most devices'}`
}
