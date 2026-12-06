import { describe, expect, it } from 'vitest'
import { MarkNotificationReadSchema } from './mobile'

describe('MarkNotificationReadSchema', () => {
  it('accepts a persisted cuid notification identifier', () => {
    const notificationId = 'cjld2cjxh0000qzrmn831i7rn'
    expect(MarkNotificationReadSchema.parse({ notificationId })).toEqual({ notificationId })
  })

  it.each([
    '',
    '123e4567-e89b-12d3-a456-426614174000',
    `c${'a'.repeat(500)}!`,
    'xjld2cjxh0000qzrmn831i7rn',
    'cjld2cjxh0000-zrmn831i7rn',
    undefined,
    null,
    123,
    {},
  ])('rejects an identifier that is not a cuid: %j', (notificationId) => {
    expect(MarkNotificationReadSchema.safeParse({ notificationId }).success).toBe(false)
  })
})
