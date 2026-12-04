import { describe, expect, it } from 'vitest'
import {
  hiddenCommentSubtreeIds,
  pruneHiddenCommentSubtrees,
  threadAuthorIds,
} from './comment-visibility'

const thread = [
  { id: 'c1', parentId: null, userId: 'alice' },
  { id: 'c2', parentId: 'c1', userId: 'hidden' },
  { id: 'c3', parentId: 'c2', userId: 'alice' },
  { id: 'c4', parentId: 'c3', userId: 'bob' },
  { id: 'c5', parentId: 'c1', userId: 'bob' },
  { id: 'c6', parentId: null, userId: 'hidden' },
  { id: 'c7', parentId: 'c6', userId: 'bob' },
]

describe('pruneHiddenCommentSubtrees', () => {
  it('keeps every comment when nobody is hidden', () => {
    expect(pruneHiddenCommentSubtrees(thread, [])).toEqual(thread)
  })

  it('removes hidden comments and every reply below them', () => {
    expect(pruneHiddenCommentSubtrees(thread, ['hidden']).map((c) => c.id)).toEqual(['c1', 'c5'])
  })

  it('removes replies regardless of the order the rows arrive in', () => {
    const reversed = [...thread].reverse()

    expect(
      pruneHiddenCommentSubtrees(reversed, ['hidden'])
        .map((c) => c.id)
        .sort(),
    ).toEqual(['c1', 'c5'])
  })

  it('keeps hidden users replies out even when the parent is visible', () => {
    const rows = [
      { id: 'root', parentId: null, userId: 'alice' },
      { id: 'reply', parentId: 'root', userId: 'hidden' },
    ]

    expect(pruneHiddenCommentSubtrees(rows, ['hidden']).map((c) => c.id)).toEqual(['root'])
  })
})

describe('hiddenCommentSubtreeIds', () => {
  it('returns the ids of hidden comments and their replies', () => {
    expect([...hiddenCommentSubtreeIds(thread, ['hidden'])].sort()).toEqual([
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
