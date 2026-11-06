import { describe, expect, it } from 'vitest'
import { MarkNotificationReadSchema } from './mobile'

describe('MarkNotificationReadSchema', () => {
  it.each(['cjld2cjxh0000qzrmn831i7rn', '123e4567-e89b-12d3-a456-426614174000'])(
    'accepts persisted notification identifier %s without imposing a UUID format',
    (notificationId) => {
      expect(MarkNotificationReadSchema.parse({ notificationId })).toEqual({ notificationId })
    },
  )

  it.each(['', undefined, null, 123, {}])(
    'rejects an empty or non-string identifier: %j',
    (notificationId) => {
      expect(MarkNotificationReadSchema.safeParse({ notificationId }).success).toBe(false)
    },
  )
})
