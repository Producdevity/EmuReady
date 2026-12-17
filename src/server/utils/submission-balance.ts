import { GAME_SUBMISSION_LIMITS } from '@/data/constants'
import { type PrismaClient } from '@orm/client'

export interface SubmissionBalance {
  gamesCount: number
  listingsCount: number
  pcListingsCount: number
  totalListingsCount: number
  buffer: number
  canSubmitGame: boolean
  reportsNeeded: number
}

export async function getSubmissionBalance(
  prisma: PrismaClient,
  userId: string,
): Promise<SubmissionBalance> {
  const [gamesCount, listingsCount, pcListingsCount] = await Promise.all([
    prisma.game.count({ where: { submittedBy: userId } }),
    prisma.listing.count({ where: { authorId: userId } }),
    prisma.pcListing.count({ where: { authorId: userId } }),
  ])

  const totalListingsCount = listingsCount + pcListingsCount
  const buffer = GAME_SUBMISSION_LIMITS.BUFFER
  const difference = gamesCount - totalListingsCount

  const canSubmitGame = difference < buffer
  const reportsNeeded = canSubmitGame ? 0 : difference - buffer + 1

  return {
    gamesCount,
    listingsCount,
    pcListingsCount,
    totalListingsCount,
    buffer,
    canSubmitGame,
    reportsNeeded,
  }
}
