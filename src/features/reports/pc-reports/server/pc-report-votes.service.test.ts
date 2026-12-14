import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { PcReportVotesRepository } from './pc-report-votes.repository'
import { PcReportVotesService, type VoteBlockGuard } from './pc-report-votes.service'

vi.mock('@/server/db', () => ({ prisma: {} }))

const USER_ID = '00000000-0000-4000-a000-000000000001'
const AUTHOR_ID = '00000000-0000-4000-a000-000000000002'
const REPLIER_ID = '00000000-0000-4000-a000-000000000003'
const PC_LISTING_ID = '00000000-0000-4000-a000-000000000010'
const COMMENT_ID = '00000000-0000-4000-a000-000000000020'

function setup() {
  const repository = new PcReportVotesRepository(prisma)
  vi.spyOn(repository, 'transaction').mockImplementation((operation) => operation(repository))
  const calls = {
    isBanned: vi.spyOn(repository, 'isBanned').mockResolvedValue(false),
    reportVoteTarget: vi
      .spyOn(repository, 'reportVoteTarget')
      .mockResolvedValue({ authorId: AUTHOR_ID }),
    findReportVote: vi.spyOn(repository, 'findReportVote').mockResolvedValue(null),
    createReportVote: vi.spyOn(repository, 'createReportVote').mockResolvedValue(),
    changeReportVote: vi.spyOn(repository, 'changeReportVote').mockResolvedValue(),
    deleteReportVote: vi.spyOn(repository, 'deleteReportVote').mockResolvedValue(),
    updateReportVoteCounts: vi.spyOn(repository, 'updateReportVoteCounts').mockResolvedValue(),
    applyReportVoteEffects: vi.spyOn(repository, 'applyReportVoteEffects').mockResolvedValue(),
    commentVoteTarget: vi.spyOn(repository, 'commentVoteTarget').mockResolvedValue({
      id: COMMENT_ID,
      userId: REPLIER_ID,
      pcListingId: PC_LISTING_ID,
      score: 4,
      pcListing: { authorId: AUTHOR_ID },
    }),
    replyChainAuthorIds: vi
      .spyOn(repository, 'replyChainAuthorIds')
      .mockResolvedValue([REPLIER_ID]),
    findCommentVote: vi.spyOn(repository, 'findCommentVote').mockResolvedValue(null),
    createCommentVote: vi.spyOn(repository, 'createCommentVote').mockResolvedValue(),
    changeCommentVote: vi.spyOn(repository, 'changeCommentVote').mockResolvedValue(),
    deleteCommentVote: vi.spyOn(repository, 'deleteCommentVote').mockResolvedValue(),
    changeCommentScore: vi.spyOn(repository, 'changeCommentScore').mockResolvedValue(5),
    applyCommentVoteEffects: vi.spyOn(repository, 'applyCommentVoteEffects').mockResolvedValue(),
  }
  const blocks: VoteBlockGuard = { assertCanVote: vi.fn().mockResolvedValue(undefined) }
  return { service: new PcReportVotesService(repository, blocks), calls, blocks }
}

describe('PcReportVotesService.voteOnReport', () => {
  let run: ReturnType<typeof setup>
  beforeEach(() => {
    run = setup()
  })

  it('creates a first vote and counts it', async () => {
    const outcome = await run.service.voteOnReport(
      { pcListingId: PC_LISTING_ID, value: true },
      USER_ID,
    )

    expect(outcome).toEqual({ action: 'created', userVote: true })
    expect(run.calls.createReportVote).toHaveBeenCalledWith(USER_ID, PC_LISTING_ID, true)
    expect(run.calls.updateReportVoteCounts).toHaveBeenCalledWith(
      PC_LISTING_ID,
      'create',
      true,
      undefined,
    )
    expect(run.blocks.assertCanVote).toHaveBeenCalledWith(USER_ID, [AUTHOR_ID], {
      existing: null,
      next: true,
    })
  })

  it('removes the vote when the same value is sent again', async () => {
    run.calls.findReportVote.mockResolvedValue({ value: true })

    const outcome = await run.service.voteOnReport(
      { pcListingId: PC_LISTING_ID, value: true },
      USER_ID,
    )

    expect(outcome).toEqual({ action: 'deleted', userVote: null })
    expect(run.calls.deleteReportVote).toHaveBeenCalledWith(USER_ID, PC_LISTING_ID)
    expect(run.calls.updateReportVoteCounts).toHaveBeenCalledWith(
      PC_LISTING_ID,
      'delete',
      undefined,
      true,
    )
  })

  it('changes the direction of an existing vote', async () => {
    run.calls.findReportVote.mockResolvedValue({ value: true })

    const outcome = await run.service.voteOnReport(
      { pcListingId: PC_LISTING_ID, value: false },
      USER_ID,
    )

    expect(outcome).toEqual({ action: 'updated', userVote: false })
    expect(run.calls.changeReportVote).toHaveBeenCalledWith(USER_ID, PC_LISTING_ID, false)
    expect(run.calls.applyReportVoteEffects).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'updated', value: false, previousValue: true }),
    )
  })

  it('refuses a shadow-banned voter before reading the report', async () => {
    run.calls.isBanned.mockResolvedValue(true)

    await expect(
      run.service.voteOnReport({ pcListingId: PC_LISTING_ID, value: true }, USER_ID),
    ).rejects.toThrow('Unable to perform this action')
    expect(run.calls.reportVoteTarget).not.toHaveBeenCalled()
  })

  it('stops when a block forbids the vote', async () => {
    vi.mocked(run.blocks.assertCanVote).mockRejectedValue(new Error('blocked'))

    await expect(
      run.service.voteOnReport({ pcListingId: PC_LISTING_ID, value: true }, USER_ID),
    ).rejects.toThrow('blocked')
    expect(run.calls.createReportVote).not.toHaveBeenCalled()
  })
})

describe('PcReportVotesService.voteOnComment', () => {
  let run: ReturnType<typeof setup>
  beforeEach(() => {
    run = setup()
  })

  it.each([
    { previous: null, requested: true, action: 'created', trust: 'upvote', change: 1, vote: true },
    {
      previous: null,
      requested: false,
      action: 'created',
      trust: 'downvote',
      change: -1,
      vote: false,
    },
    {
      previous: true,
      requested: false,
      action: 'updated',
      trust: 'change',
      change: -2,
      vote: false,
    },
    { previous: false, requested: true, action: 'updated', trust: 'change', change: 2, vote: true },
    { previous: true, requested: true, action: 'deleted', trust: 'remove', change: -1, vote: null },
    { previous: false, requested: null, action: 'deleted', trust: 'remove', change: 1, vote: null },
  ] as const)('from $previous with $requested: $action, score change $change', async (example) => {
    run.calls.findCommentVote.mockResolvedValue(
      example.previous === null ? null : { value: example.previous },
    )

    const outcome = await run.service.voteOnComment(
      { commentId: COMMENT_ID, value: example.requested },
      USER_ID,
    )

    expect(outcome).toEqual({ userVote: example.vote, score: 5 })
    expect(run.calls.changeCommentScore).toHaveBeenCalledWith(COMMENT_ID, example.change)
    expect(run.calls.applyCommentVoteEffects).toHaveBeenCalledWith(
      expect.objectContaining({
        action: example.action,
        trustAction: example.trust,
        previousValue: example.previous,
        scoreChange: example.change,
        voterId: USER_ID,
        score: 5,
      }),
    )
  })

  it('does nothing when removing a vote that does not exist', async () => {
    const outcome = await run.service.voteOnComment({ commentId: COMMENT_ID, value: null }, USER_ID)

    expect(outcome).toEqual({ userVote: null, score: 4 })
    expect(run.calls.changeCommentScore).not.toHaveBeenCalled()
    expect(run.calls.applyCommentVoteEffects).not.toHaveBeenCalled()
  })

  it('refuses a shadow-banned voter before reading the comment', async () => {
    run.calls.isBanned.mockResolvedValue(true)

    await expect(
      run.service.voteOnComment({ commentId: COMMENT_ID, value: true }, USER_ID),
    ).rejects.toThrow('Unable to perform this action')
    expect(run.calls.commentVoteTarget).not.toHaveBeenCalled()
    expect(run.calls.createCommentVote).not.toHaveBeenCalled()
  })

  it('checks blocks against the report author and the reply chain', async () => {
    await run.service.voteOnComment({ commentId: COMMENT_ID, value: true }, USER_ID)

    expect(run.blocks.assertCanVote).toHaveBeenCalledWith(USER_ID, [AUTHOR_ID, REPLIER_ID], {
      existing: null,
      next: true,
    })
  })
})
