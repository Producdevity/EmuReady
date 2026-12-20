import { describe, expect, it } from 'vitest'
import { GetNotificationsSchema } from './notification'

describe('GetNotificationsSchema', () => {
  it('takes pages only, so an offset cannot move the read away from the reported page', () => {
    expect(GetNotificationsSchema.parse({ limit: 20, offset: 5 })).toEqual({ limit: 20 })
  })

  it('accepts a page with its filters', () => {
    expect(GetNotificationsSchema.parse({ limit: 20, page: 3, isRead: false })).toEqual({
      limit: 20,
      page: 3,
      isRead: false,
    })
  })
})
