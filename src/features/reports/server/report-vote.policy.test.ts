import { describe, expect, it } from 'vitest'
import { DomainError } from '@/lib/errors'
import { assertCanVoteOnReports } from './report-vote.policy'

describe('assertCanVoteOnReports', () => {
  it('refuses a banned voter without revealing the ban', () => {
    expect(() => assertCanVoteOnReports({ isBanned: true })).toThrow(
      new DomainError({ kind: 'FORBIDDEN', message: 'Unable to perform this action' }),
    )
  })
})
