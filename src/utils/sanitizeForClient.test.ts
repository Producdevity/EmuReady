import { describe, it, expect } from 'vitest'
import { Role } from '@orm'
import sanitizeForClient from './sanitizeForClient'

describe('sanitizeForClient', () => {
  it('should handle Date objects', () => {
    const date = new Date('2023-01-01T00:00:00.000Z')
    const input = { createdAt: date }
    const result = sanitizeForClient(input)

    expect(result.createdAt).toBeInstanceOf(Date)
    expect(result.createdAt.getTime()).toBe(date.getTime())
  })

  it('should handle complex data structures', () => {
    const input = {
      id: '123e4567-e89b-12d3-a456-426614174000',
      createdAt: new Date(),
      user: {
        name: 'Test User',
        roles: [Role.USER, Role.AUTHOR],
      },
      metadata: {
        count: 42,
        active: true,
        tags: ['tag1', 'tag2'],
      },
      optional: undefined,
      nullable: null,
    }

    const result = sanitizeForClient(input)
    expect(result).toEqual(input)
    expect(result.createdAt).toBeInstanceOf(Date)
  })

  it('should return a new object reference', () => {
    const input = { name: 'test' }
    const result = sanitizeForClient(input)

    expect(result).toEqual(input)
    expect(result).not.toBe(input)
  })
})
