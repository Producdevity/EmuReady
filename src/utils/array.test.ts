import { describe, expect, it } from 'vitest'
import { groupBy } from './array'

describe('groupBy', () => {
  it('keeps the order of the groups and of their items', () => {
    const groups = groupBy(['ape', 'bat', 'ant', 'bee'], (word) => word.charAt(0))

    expect([...groups]).toEqual([
      ['a', ['ape', 'ant']],
      ['b', ['bat', 'bee']],
    ])
  })

  it('gives no groups for no items', () => {
    expect(groupBy([], String).size).toBe(0)
  })
})
