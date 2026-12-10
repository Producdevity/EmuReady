'use client'

import VotingHelpModal from '@/app/listings/[id]/components/VotingHelpModal'
import { VoteButtons } from '@/components/ui'
import { api } from '@/lib/api'
import { type RouterInput } from '@/types/trpc'

interface Props {
  pcListingId: string
  currentVote: boolean | null
  upVoteCount: number
  totalVotes: number
  onVoteSuccess?: () => void
}

function PcVoteButtons(props: Props) {
  const voteMutation = api.pcListings.vote.useMutation({
    onSuccess: () => {
      props.onVoteSuccess?.()
    },
  })

  const handleVote = async (value: boolean) => {
    voteMutation.mutate({
      pcListingId: props.pcListingId,
      value,
    } satisfies RouterInput['pcListings']['vote'])
  }

  return (
    <VoteButtons
      listingId={props.pcListingId}
      currentVote={props.currentVote}
      upVoteCount={props.upVoteCount}
      totalVotes={props.totalVotes}
      onVote={handleVote}
      onVoteSuccess={props.onVoteSuccess}
      isLoading={voteMutation.isPending}
      reportType="pc"
      VotingHelpModal={VotingHelpModal}
      labels={{
        signInMessage: 'Please sign in to verify this PC listing',
      }}
    />
  )
}

export default PcVoteButtons
