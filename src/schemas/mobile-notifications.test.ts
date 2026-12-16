import { describe, expect, it } from 'vitest'
import { MarkNotificationReadSchema } from './mobile'

describe('MarkNotificationReadSchema', () => {
  it('accepts a uuid', () => {
    const notificationId = '123e4567-e89b-12d3-a456-426614174000'
    expect(MarkNotificationReadSchema.parse({ notificationId })).toEqual({ notificationId })
  })

  it.each([
    '',
    'cjld2cjxh0000qzrmn831i7rn',
    `c${'a'.repeat(500)}!`,
    '123e4567-e89b-12d3-a456-42661417400',
    undefined,
    null,
    123,
    {},
  ])('rejects an identifier that is not a uuid: %j', (notificationId) => {
    expect(MarkNotificationReadSchema.safeParse({ notificationId }).success).toBe(false)
  })
})
