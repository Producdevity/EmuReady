import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GetNotificationsSchema } from '@/schemas/notification'
import { type PrismaClient } from '@orm/client'
import { NotificationInboxRepository } from './notification-inbox.repository'
import { NotificationInboxService } from './notification-inbox.service'

const prisma = {} as PrismaClient

describe('NotificationInboxService.list', () => {
  beforeEach(() => {
    vi.spyOn(NotificationInboxRepository.prototype, 'list').mockResolvedValue([])
    vi.spyOn(NotificationInboxRepository.prototype, 'count').mockResolvedValue(45)
  })

  it('reads the requested page and reports the same position', async () => {
    const result = await new NotificationInboxService(prisma).list('user-1', { limit: 20, page: 3 })

    expect(NotificationInboxRepository.prototype.list).toHaveBeenCalledWith(
      'user-1',
      { isRead: undefined, category: undefined },
      { skip: 40, take: 20 },
    )
    expect(result.pagination).toMatchObject({
      total: 45,
      page: 3,
      offset: 40,
      pages: 3,
      hasNextPage: false,
      hasPreviousPage: true,
    })
  })

  it('reads the first page when no page is given', async () => {
    const result = await new NotificationInboxService(prisma).list('user-1', { limit: 20 })

    expect(NotificationInboxRepository.prototype.list).toHaveBeenCalledWith(
      'user-1',
      expect.anything(),
      { skip: 0, take: 20 },
    )
    expect(result.pagination).toMatchObject({ page: 1, offset: 0 })
  })
})

describe('GetNotificationsSchema', () => {
  it('takes pages only, so an offset cannot move the read away from the reported page', () => {
    expect(GetNotificationsSchema.parse({ limit: 20, offset: 5 })).toEqual({ limit: 20 })
  })
})
