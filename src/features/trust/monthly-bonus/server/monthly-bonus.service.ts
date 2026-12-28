import { startOfMonth, subDays } from 'date-fns'
import { type MonthlyBonusResult } from '@/features/trust/monthly-bonus/shared/monthly-bonus.schemas'
import { TRUST_CONFIG } from '@/lib/trust/config'
import { TrustService } from '@/lib/trust/service'
import { TrustAction, type PrismaClient } from '@orm/client'
import { listActiveClerkIds } from './active-users.client'
import { MonthlyBonusRepository } from './monthly-bonus.repository'

function payUser(prisma: PrismaClient, userId: string, unpaidSince: Date): Promise<boolean> {
  return prisma.$transaction(async (transaction) => {
    if (!(await new MonthlyBonusRepository(transaction).lockUnpaidUser(userId, unpaidSince))) {
      return false
    }
    await TrustService.inTransaction(transaction).logAction({
      userId,
      action: TrustAction.MONTHLY_ACTIVE_BONUS,
      metadata: { reason: 'Monthly active user bonus' },
    })
    return true
  })
}

export async function payMonthlyBonus(prisma: PrismaClient): Promise<MonthlyBonusResult> {
  const now = new Date()
  const unpaidSince = startOfMonth(now)
  const userIds = await new MonthlyBonusRepository(prisma).findUnpaidUserIds({
    clerkIds: await listActiveClerkIds(subDays(now, TRUST_CONFIG.MAX_DAYS_INACTIVE_FOR_BONUS)),
    createdBefore: subDays(now, TRUST_CONFIG.MIN_ACCOUNT_AGE_DAYS_FOR_BONUS),
    unpaidSince,
  })

  const result: MonthlyBonusResult = { processedUsers: 0, errors: [] }
  for (const userId of userIds) {
    try {
      if (await payUser(prisma, userId, unpaidSince)) result.processedUsers++
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Unknown error'
      result.errors.push(`Failed to process user ${userId}: ${reason}`)
    }
  }
  return result
}
