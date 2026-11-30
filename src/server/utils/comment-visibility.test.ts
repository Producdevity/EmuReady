import { describe, expect, it } from 'vitest'
import { pruneHiddenCommentSubtrees } from './comment-visibility'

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
