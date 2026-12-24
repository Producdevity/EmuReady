'use client'

import { SignInButton, useUser } from '@clerk/nextjs'
import { CircleHelp, ThumbsDown, ThumbsUp } from 'lucide-react'
import { startTransition, useOptimistic, useState } from 'react'
import { Button, Card } from '@/components/ui'
import { type ReportType, trackEvent } from '@/lib/analytics'
import { toggleVote, type VoteState } from '@/utils/vote'
import VotingHelpModal from './VotingHelpModal'

interface Props {
  currentVote: boolean | null
  upVoteCount: number
  totalVotes: number
  /** Resolves when the report shows the saved vote. The page reports failures. */
  onVote: (value: boolean) => Promise<unknown>
  isLoading: boolean
  reportType: ReportType
}

export function VoteButtons(props: Props) {
  const { user, isLoaded } = useUser()
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  const [votes, showVotes] = useOptimistic<VoteState>({
    vote: props.currentVote,
    upVotes: props.upVoteCount,
    totalVotes: props.totalVotes,
  })

  const handleVote = (value: boolean) => {
    const voteDirection = votes.vote === value ? 'remove' : value ? 'up' : 'down'

    startTransition(async () => {
      showVotes(toggleVote(votes, value))
      try {
        await props.onVote(value)
      } catch {
        return
      }
      trackEvent('report_vote', { report_type: props.reportType, vote_direction: voteDirection })
    })
  }

  return (
    <Card className="mt-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Was this report helpful?</h2>
          <p className="text-soft">{describeVotes(votes)}</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="How votes work"
          title="How votes work"
          onClick={() => setIsHelpOpen(true)}
          className="-mt-2 -mr-2 text-soft"
        >
          <CircleHelp aria-hidden />
        </Button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          icon={ThumbsUp}
          onClick={() => handleVote(true)}
          disabled={!user || props.isLoading}
          aria-pressed={votes.vote === true}
          className="max-desk:flex-1"
        >
          Yes
        </Button>
        <Button
          variant="secondary"
          icon={ThumbsDown}
          onClick={() => handleVote(false)}
          disabled={!user || props.isLoading}
          aria-pressed={votes.vote === false}
          className="max-desk:flex-1"
        >
          No
        </Button>
        {isLoaded && !user && (
          <p className="text-soft max-desk:basis-full">
            <SignInButton mode="modal">
              <button
                type="button"
                className="cursor-pointer font-semibold text-accent hover:underline"
              >
                Sign in
              </button>
            </SignInButton>{' '}
            to vote
          </p>
        )}
      </div>

      <VotingHelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
    </Card>
  )
}

function describeVotes(votes: VoteState): string {
  if (votes.totalVotes === 0) return 'No votes.'
  return `${votes.upVotes} of ${votes.totalVotes} ${votes.totalVotes === 1 ? 'user' : 'users'} found it helpful.`
}
