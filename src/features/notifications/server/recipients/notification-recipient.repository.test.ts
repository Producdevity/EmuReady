import { describe, expect, it } from 'vitest'
import { isBulkAudience } from './notification-recipient.repository'

describe('isBulkAudience', () => {
  it.each([
    [{ kind: 'users', userIds: ['user-a'] }, false],
    [{ kind: 'staff' }, false],
    [{ kind: 'game_followers', targetId: 'game-1' }, true],
    [{ kind: 'device', targetId: 'device-1' }, true],
    [{ kind: 'soc', targetId: 'soc-1' }, true],
    [{ kind: 'entitled' }, true],
    [{ kind: 'all' }, true],
  ] as const)('%o is bulk: %s', (audience, bulk) => {
    expect(isBulkAudience(audience)).toBe(bulk)
  })
})
