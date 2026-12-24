import { describe, expect, it } from 'vitest'
import { verdictRank } from './verdict-rank'

describe('verdictRank', () => {
  it('has no verdict without reports', () => {
    expect(verdictRank(new Map())).toBeNull()
    expect(verdictRank(new Map([[1, 0]]))).toBeNull()
  })

  it('takes the rank most reports give', () => {
    expect(
      verdictRank(
        new Map([
          [1, 2],
          [2, 3],
          [5, 1],
        ]),
      ),
    ).toBe(2)
  })

  it('gives a tie to the worse rank, whatever the order', () => {
    expect(
      verdictRank(
        new Map([
          [4, 2],
          [1, 2],
        ]),
      ),
    ).toBe(4)
    expect(
      verdictRank(
        new Map([
          [1, 2],
          [4, 2],
        ]),
      ),
    ).toBe(4)
  })
})
