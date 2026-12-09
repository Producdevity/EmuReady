import { describe, expect, it } from 'vitest'
import { MarkNotificationReadSchema } from './mobile'

describe('MarkNotificationReadSchema', () => {
  it.each([
    ['a legacy cuid', 'cjld2cjxh0000qzrmn831i7rn'],
    ['a uuid written by the event pipeline', '123e4567-e89b-12d3-a456-426614174000'],
  ])('accepts %s', (_label, notificationId) => {
    expect(MarkNotificationReadSchema.parse({ notificationId })).toEqual({ notificationId })
  })

  it.each([
    '',
    `c${'a'.repeat(500)}!`,
    'xjld2cjxh0000qzrmn831i7rn',
    'cjld2cjxh0000-zrmn831i7rn',
    '123e4567-e89b-12d3-a456-42661417400',
    undefined,
    null,
    123,
    {},
  ])('rejects an identifier that is neither a cuid nor a uuid: %j', (notificationId) => {
    expect(MarkNotificationReadSchema.safeParse({ notificationId }).success).toBe(false)
  })
})
