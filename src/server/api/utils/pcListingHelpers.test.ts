import { describe, expect, it } from 'vitest'
import { ApprovalStatus } from '@orm/client'
import { buildPcListingWhere } from './pcListingHelpers'

describe('buildPcListingWhere', () => {
  const baseWhere = { status: ApprovalStatus.APPROVED }

  it('excludes reports whose author is in the hidden user list', () => {
    const where = buildPcListingWhere(baseWhere, true, null, 'viewer-1', ['hidden-1', 'hidden-2'])

    expect(where).toEqual({
      status: ApprovalStatus.APPROVED,
      AND: [{ NOT: { author: { id: { in: ['hidden-1', 'hidden-2'] } } } }],
    })
  })

  it('adds no author clause when the hidden list is empty', () => {
    expect(buildPcListingWhere(baseWhere, true, null, 'viewer-1', [])).toEqual(baseWhere)
  })

  it('adds no author clause when no hidden list is given', () => {
    expect(buildPcListingWhere(baseWhere, true, null, 'viewer-1')).toEqual(baseWhere)
  })

  it('keeps conditions already present in AND', () => {
    const existing = { gameId: 'game-1' }

    const where = buildPcListingWhere({ ...baseWhere, AND: [existing] }, true, null, 'viewer-1', [
      'hidden-1',
    ])

    expect(where.AND).toEqual([existing, { NOT: { author: { id: { in: ['hidden-1'] } } } }])
  })

  it('does not mutate the base where', () => {
    buildPcListingWhere(baseWhere, true, null, 'viewer-1', ['hidden-1'])

    expect(baseWhere).toEqual({ status: ApprovalStatus.APPROVED })
  })
})
