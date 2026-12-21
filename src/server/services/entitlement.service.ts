import { AppError } from '@/lib/errors'
import { EntitlementsRepository } from '@/server/repositories/entitlements.repository'
import { assertPaidAppPurchase, fetchPlayOrder } from '@/server/services/googlePlayOrders.service'
import { type PrismaClient } from '@orm/client'

function isPlayVerificationEnabled() {
  return process.env.ENABLE_ANDROID_ENTITLEMENT_VERIFICATION === 'true'
}

class EntitlementService {
  constructor(private readonly entitlements: EntitlementsRepository) {}

  async listActive(userId: string) {
    const items = await this.entitlements.listActiveByUser(userId)
    return {
      items,
      eligible: items.length > 0,
      playVerificationEnabled: isPlayVerificationEnabled(),
    }
  }

  async claimPlayOrder(userId: string, orderId: string) {
    if (!isPlayVerificationEnabled()) {
      return AppError.operationNotAllowed('Android entitlement verification is disabled')
    }
    const packageName = process.env.ANDROID_PACKAGE_NAME
    if (!packageName) return AppError.internalError('ANDROID_PACKAGE_NAME missing')

    assertPaidAppPurchase(await fetchPlayOrder(packageName, orderId))
    await this.entitlements.claimPlayOrder(userId, orderId)
  }
}

export function createEntitlementService(prisma: PrismaClient) {
  return new EntitlementService(new EntitlementsRepository(prisma))
}
