import { describe, expect, it } from 'vitest'
import { hiddenCommentSubtreeIds, threadAuthorIds } from './comment-visibility'

const thread = [
  { id: 'c1', parentId: null, userId: 'alice' },
  { id: 'c2', parentId: 'c1', userId: 'hidden' },
  { id: 'c3', parentId: 'c2', userId: 'alice' },
  { id: 'c4', parentId: 'c3', userId: 'bob' },
  { id: 'c5', parentId: 'c1', userId: 'bob' },
  { id: 'c6', parentId: null, userId: 'hidden' },
  { id: 'c7', parentId: 'c6', userId: 'bob' },
]

describe('hiddenCommentSubtreeIds', () => {
  it('hides nothing when nobody is hidden', () => {
    expect(hiddenCommentSubtreeIds(thread, []).size).toBe(0)
  })

  it.each([
    ['in order', thread],
    ['in reverse order', [...thread].reverse()],
  ])('returns hidden comments and every reply below them, rows %s', (_order, rows) => {
    expect([...hiddenCommentSubtreeIds(rows, ['hidden'])].sort()).toEqual([
      'c2',
      'c3',
      'c4',
      'c6',
      'c7',
    ])
  })
})

describe('threadAuthorIds', () => {
  it('collects the authors of a comment and every ancestor', () => {
    expect(threadAuthorIds(thread, 'c4').sort()).toEqual(['alice', 'bob', 'hidden'])
  })

  it('returns only the top-level author for a top-level comment', () => {
    expect(threadAuthorIds(thread, 'c6')).toEqual(['hidden'])
  })

  it('returns nothing for an unknown comment and stops on a parent cycle', () => {
    expect(threadAuthorIds(thread, 'missing')).toEqual([])
    const cycle = [
      { id: 'a', parentId: 'b', userId: 'alice' },
      { id: 'b', parentId: 'a', userId: 'bob' },
    ]
    expect(threadAuthorIds(cycle, 'a').sort()).toEqual(['alice', 'bob'])
  })
})
