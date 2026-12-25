import { Badge, DetailList, DetailRow } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'

const HIGH_PER_DAY = 10
const SPAM_PER_DAY = 50

interface Props {
  overview: RouterOutput['users']['getSocialOverview']
}

/** How fast someone follows others and asks for friends, which gives away automated accounts. */
export function SocialActivity(props: Props) {
  const { counts, rateIndicators: rates } = props.overview
  const rows = [
    {
      label: 'Follows sent',
      day: rates.followsSentLast24h,
      week: rates.followsSentLast7d,
    },
    {
      label: 'Follows received',
      day: rates.followsReceivedLast24h,
      week: rates.followsReceivedLast7d,
    },
    {
      label: 'Friend requests sent',
      day: rates.friendRequestsSentLast24h,
      week: rates.friendRequestsSentLast7d,
    },
  ]

  return (
    <div>
      <DetailList>
        {rows.map((row) => (
          <DetailRow key={row.label} label={row.label}>
            <span className="inline-flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
              {row.day >= SPAM_PER_DAY ? (
                <Badge variant="danger">Possible spam</Badge>
              ) : (
                row.day >= HIGH_PER_DAY && <Badge variant="warning">Many</Badge>
              )}
              {`${row.day.toLocaleString('en')} in 24 hours, ${row.week.toLocaleString('en')} in 7 days`}
            </span>
          </DetailRow>
        ))}
        <DetailRow label="Open friend requests">
          {`${counts.pendingFriendRequestsSent} sent, ${counts.pendingFriendRequestsReceived} received`}
        </DetailRow>
        <DetailRow label="Blocked by">{counts.blockedBy.toLocaleString('en')}</DetailRow>
      </DetailList>
      <p className="mt-3 text-sm text-soft">
        {`${SPAM_PER_DAY} or more in 24 hours is marked as possible spam.`}
      </p>
    </div>
  )
}
