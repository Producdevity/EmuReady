import analytics from '@/lib/analytics'
import { logger } from '@/lib/logger'
import { type VoteEffectsRepository } from './vote-effects.repository'

interface Input {
  listingId: string
  userId: string
  action: 'created' | 'updated' | 'deleted'
  value: boolean
  previousValue: boolean | null
}

export class VoteEffectsService {
  constructor(private readonly repository: VoteEffectsRepository) {}

  async afterCommit(input: Input): Promise<void> {
    try {
      analytics.engagement.vote({
        listingId: input.listingId,
        voteValue: input.action === 'deleted' ? null : input.value,
        previousVote: input.previousValue,
      })
    } catch (error) {
      logger.error('Committed vote analytics failed', error)
    }

    if (input.action !== 'created') return
    try {
      if (await this.repository.isFirstRecordedVote(input.userId)) {
        analytics.userJourney.firstTimeAction({ userId: input.userId, action: 'first_vote' })
      }
    } catch (error) {
      logger.error('Committed vote milestone analytics failed', error)
    }
  }
}
