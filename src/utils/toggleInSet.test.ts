import { expect, it } from 'vitest'
import toggleInSet from './toggleInSet'

it('adds a missing item and removes a present one without changing the set', () => {
  const set = new Set([1, 2])

  expect(toggleInSet(set, 3)).toEqual(new Set([1, 2, 3]))
  expect(toggleInSet(set, 2)).toEqual(new Set([1]))
  expect(set).toEqual(new Set([1, 2]))
})
