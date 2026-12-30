import { ApprovalStatus } from '@orm/client'
import { type FoundIgdbGame } from './game-catalog.repository'

export interface WantedGame {
  igdbId: number
  title?: string
  systemId: string
}

export function bestMatch(
  matches: FoundIgdbGame[],
  { igdbId, title }: WantedGame,
): FoundIgdbGame | null {
  const usable = matches.filter(({ status }) => status !== ApprovalStatus.REJECTED)
  const candidates = usable.length > 0 ? usable : matches
  return (
    candidates.find((game) => game.igdbId === igdbId) ??
    candidates.find((game) => game.title === title) ??
    candidates[0] ??
    null
  )
}
