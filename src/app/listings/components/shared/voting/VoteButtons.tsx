'use client'

import { SignInButton, useUser } from '@clerk/nextjs'
import { Info, ThumbsDown, ThumbsUp } from 'lucide-react'
import Link from 'next/link'
import { startTransition, useOptimistic, useState } from 'react'
import { Button, Card, TickingNumber } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { useIsVisitor } from '@/hooks/useIsVisitor'
import useMounted from '@/hooks/useMounted'
import { type ReportType, trackEvent } from '@/lib/analytics'
import { cn } from '@/lib/utils'
import { toggleVote, type VoteState } from '@/utils/vote'
import VotingHelpModal from './VotingHelpModal'

interface Props {
  gameId: string
  /** Authors see the votes on their own report without the question. */
  isOwnReport: boolean
  currentVote: boolean | null
  upVoteCount: number
  totalVotes: number
  /** Resolves when the report shows the saved vote. The page reports failures. */
  onVote: (value: boolean) => Promise<unknown>
  isLoading: boolean
  reportType: ReportType
  className?: string
}

export function VoteButtons(props: Props) {
  const { user, isLoaded } = useUser()
  const isMounted = useMounted()
  const isVisitor = useIsVisitor()
  // Only a visitor gets a report from the server.
  const isSignedOut = isLoaded ? !user : isVisitor || !isMounted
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
    <Card className={cn('flex flex-wrap items-center gap-x-5 gap-y-3.5', props.className)}>
      <div className="min-w-0 flex-1 max-desk:basis-full">
        <div className="flex items-center gap-1">
          <h2 className="font-semibold">
            {props.isOwnReport ? 'Votes' : 'Was this report helpful?'}
          </h2>
          <Button
            variant="ghost"
            size="icon"
            aria-label="How votes work"
            title="How votes work"
            onClick={() => setIsHelpOpen(true)}
            className="-my-2 size-10 text-soft"
          >
            <Info aria-hidden className="size-4.5" />
          </Button>
        </div>
        <p className="text-soft">
          {votes.totalVotes === 0 ? (
            'No votes.'
          ) : (
            <>
              <TickingNumber value={votes.upVotes}>
                {`${votes.upVotes} of ${votes.totalVotes}`}
              </TickingNumber>{' '}
              <span>{`${votes.totalVotes === 1 ? 'user' : 'users'} found it helpful.`}</span>
            </>
          )}
        </p>
        {!props.isOwnReport && (
          <p className="text-soft">
            {votes.vote === null
              ? 'You have not voted.'
              : `You voted ${votes.vote ? 'Yes' : 'No'}.`}
            {votes.vote === false && (
              <>
                {' '}
                <Link
                  href={`${REPORT_KINDS[props.reportType].path}/new?gameId=${props.gameId}`}
                  className="font-semibold text-accent hover:underline"
                >
                  Add your report
                </Link>
              </>
            )}
          </p>
        )}
      </div>

      {!props.isOwnReport &&
        (isSignedOut ? (
          <SignInButton mode="modal">
            <Button variant="secondary" className="max-desk:flex-1">
              Sign in to vote
            </Button>
          </SignInButton>
        ) : (
          <div className="flex gap-3 max-desk:flex-1">
            <Button
              variant="secondary"
              icon={ThumbsUp}
              onClick={() => handleVote(true)}
              disabled={!user}
              isBusy={props.isLoading}
              aria-pressed={votes.vote === true}
              className="max-desk:flex-1"
            >
              Yes
            </Button>
            <Button
              variant="secondary"
              icon={ThumbsDown}
              onClick={() => handleVote(false)}
              disabled={!user}
              isBusy={props.isLoading}
              aria-pressed={votes.vote === false}
              className="max-desk:flex-1"
            >
              No
            </Button>
          </div>
        ))}

      <VotingHelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
    </Card>
  )
}
