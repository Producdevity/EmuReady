import { startOfMonth, subDays } from 'date-fns'
import { TRUST_CONFIG } from '@/lib/trust/config'
import { TrustService } from '@/lib/trust/service'
import { TrustAction, type PrismaClient } from '@orm/client'
import { listActiveClerkIds } from './active-users.client'
import { MonthlyBonusRepository } from './monthly-bonus.repository'
import { type MonthlyBonusResult } from '../shared/monthly-bonus.schemas'

export async function payMonthlyBonus(prisma: PrismaClient): Promise<MonthlyBonusResult> {
  const now = new Date()
  const userIds = await new MonthlyBonusRepository(prisma).findUnpaidUserIds({
    clerkIds: await listActiveClerkIds(subDays(now, TRUST_CONFIG.MAX_DAYS_INACTIVE_FOR_BONUS)),
    createdBefore: subDays(now, TRUST_CONFIG.MIN_ACCOUNT_AGE_FOR_BONUS),
    unpaidSince: startOfMonth(now),
  })

  const trust = new TrustService(prisma)
  const result: MonthlyBonusResult = { processedUsers: 0, errors: [] }
  for (const userId of userIds) {
    try {
      await trust.logAction({
        userId,
        action: TrustAction.MONTHLY_ACTIVE_BONUS,
        metadata: { reason: 'Monthly active user bonus' },
      })
      result.processedUsers++
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Unknown error'
      result.errors.push(`Failed to process user ${userId}: ${reason}`)
    }
  }
  return result
}
