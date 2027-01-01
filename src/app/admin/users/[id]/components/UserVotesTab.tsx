import Link from 'next/link'
import { UserVoteList } from '@/app/admin/components/votes/UserVoteList'
import { VoteCountActions } from '@/app/admin/components/votes/VoteCountActions'
import { VoteWarning } from '@/app/admin/components/votes/VoteWarning'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { AdminNotice } from '@/components/admin'
import { Button } from '@/components/ui'
import { api } from '@/lib/api'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { formatCountLabel } from '@/utils/text'
import { type Role } from '@orm'

interface Props {
  user: { id: string; name: string; role: Role }
}

export function UserVotesTab(props: Props) {
  const { user } = props
  const viewer = api.users.me.useQuery().data
  const canInvestigate = hasPermission(viewer?.permissions, PERMISSIONS.MANAGE_USER_BANS)
  const analysis = api.voteInvestigation.analyzePatterns.useQuery(
    { userId: user.id },
    { enabled: canInvestigate },
  ).data

  if (viewer && !canInvestigate) {
    return (
      <AdminNotice title="You cannot see these votes">
        Votes are shown to staff who can ban users.
      </AdminNotice>
    )
  }
  if (!canInvestigate) return null

  return (
    <>
      {analysis && <VoteWarning flags={analysis.flags} />}
      <div className="flex flex-wrap items-center gap-3">
        <p className="mr-auto text-soft">
          {analysis &&
            [
              formatCountLabel('counted vote', analysis.summary.totalVotes),
              `${Math.round(analysis.summary.downvotePercentage)}% No`,
              `${analysis.summary.nullifiedVotes.toLocaleString('en')} not counted`,
            ].join(', ')}
        </p>
        <Button asChild variant="secondary" size="sm">
          <Link href={`${ADMIN_ROUTES.VOTE_INVESTIGATION}?userId=${user.id}`}>Investigate</Link>
        </Button>
        {analysis && <VoteCountActions user={user} summary={analysis.summary} />}
      </div>
      <UserVoteList userId={user.id} />
    </>
  )
}
