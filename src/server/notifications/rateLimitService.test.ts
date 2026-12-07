import { afterEach, describe, expect, it, vi } from 'vitest'
import { NotificationType } from '@orm/client'
import { NotificationRateLimitService } from './rateLimitService'

vi.mock('@/server/db', () => ({
  prisma: { notificationPreference: { findUnique: vi.fn().mockResolvedValue(null) } },
}))

async function sendToEach(
  service: NotificationRateLimitService,
  userIds: string[],
  type: NotificationType,
) {
  const results: boolean[] = []
  for (const userId of userIds) {
    const status = await service.checkRateLimit(userId, type)
    results.push(status.allowed)
    if (status.allowed) service.recordNotification(userId, type)
  }
  return results
}

describe('NotificationRateLimitService', () => {
  const services: NotificationRateLimitService[] = []

  function createService() {
    const service = new NotificationRateLimitService()
    services.push(service)
    return service
  }

  afterEach(() => {
    for (const service of services.splice(0)) service.destroy()
  })

  const recipients = Array.from({ length: 20 }, (_, index) => `user-${index}`)

  it.each([
    NotificationType.FEATURE_ANNOUNCEMENT,
    NotificationType.MAINTENANCE_NOTICE,
    NotificationType.NEW_DEVICE_LISTING,
    NotificationType.GAME_ADDED,
  ])('lets a %s broadcast reach every recipient', async (type) => {
    const results = await sendToEach(createService(), recipients, type)

    expect(results).toEqual(recipients.map(() => true))
  })

  it('still limits repeated notifications to the same recipient', async () => {
    const service = createService()

    const results = await sendToEach(
      service,
      ['user-1', 'user-1'],
      NotificationType.MAINTENANCE_NOTICE,
    )

    expect(results).toEqual([true, false])
  })
})
