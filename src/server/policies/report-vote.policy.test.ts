import { TRPCError } from '@trpc/server'
import { describe, expect, it } from 'vitest'
import { assertCanVoteOnReports } from './report-vote.policy'

describe('assertCanVoteOnReports', () => {
  it('lets a voter in good standing vote', () => {
    expect(() => assertCanVoteOnReports({ isBanned: false })).not.toThrow()
  })

  it('refuses a banned voter without revealing the ban', () => {
    expect(() => assertCanVoteOnReports({ isBanned: true })).toThrow(
      new TRPCError({ code: 'FORBIDDEN', message: 'Unable to perform this action' }),
    )
  })
})
