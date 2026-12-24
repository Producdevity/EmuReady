'use client'

import { LoadingSpinner, Modal } from '@/components/ui'
import { api } from '@/lib/api'
import { type ListingType } from '@/schemas/common'
import { ApprovalSection } from './ApprovalSection'
import { VotesSection } from './VotesSection'

interface Props {
  reportType: ListingType
  reportId: string
  onClose: () => void
}

export function ModeratorInfoDialog(props: Props) {
  const router = props.reportType === 'handheld' ? api.listings : api.pcListings
  const infoQuery = router.moderatorInfo.useQuery(
    { id: props.reportId },
    { refetchOnWindowFocus: false },
  )

  return (
    <Modal isOpen onClose={props.onClose} title="Moderator info" size="2xl">
      {infoQuery.data ? (
        <div className="space-y-6">
          <ApprovalSection approval={infoQuery.data.approval} />
          <VotesSection votes={infoQuery.data.votes} voteCounts={infoQuery.data.voteCounts} />
        </div>
      ) : infoQuery.isError ? (
        <p role="alert" className="py-8 text-center text-danger">
          Failed to load moderator info.
        </p>
      ) : (
        <LoadingSpinner />
      )}
    </Modal>
  )
}
