import { type RouterOutput } from '@/types/trpc'

type WellRatedGames = RouterOutput['reportRatings']['wellRatedGames']

export function wellRatedTitle(
  answer: Pick<WellRatedGames, 'hardwareName'> | undefined,
  systemName?: string,
): string {
  const games = systemName ? `${systemName} games` : 'Games'
  return `${games} that run well on ${answer?.hardwareName ?? 'most devices'}`
}
