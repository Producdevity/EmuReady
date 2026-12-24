import { ApprovalStatusBadge, LocalizedDate } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'
import { ApprovalStatus } from '@orm'
import { AdminUserLink } from './AdminUserLink'

type ModeratorInfo = NonNullable<RouterOutput['listings']['moderatorInfo']>

interface Props {
  approval: ModeratorInfo['approval']
}

export function ApprovalSection(props: Props) {
  const { status, processedBy, processedAt, processedNotes } = props.approval

  return (
    <div className="space-y-2">
      <h3 className="font-semibold">Approval</h3>
      <div className="flex flex-wrap items-center gap-3 text-soft">
        <ApprovalStatusBadge status={status} showText />
        {processedBy && (
          <span>
            by <AdminUserLink userId={processedBy.id} name={processedBy.name} />
          </span>
        )}
        {processedAt && <LocalizedDate date={processedAt} format="timeAgo" />}
      </div>
      {processedNotes && <p className="rounded-xl bg-well px-4 py-3">{processedNotes}</p>}
      {status === ApprovalStatus.PENDING && <p className="text-soft">Not yet reviewed</p>}
    </div>
  )
}
