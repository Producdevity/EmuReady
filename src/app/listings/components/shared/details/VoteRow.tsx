import { Badge, LocalizedDate, TrustLevelBadge } from '@/components/ui'
import { cn } from '@/lib/utils'
import { type RouterOutput } from '@/types/trpc'
import { AdminUserLink } from './AdminUserLink'
import { VoteDirectionIcon } from './VoteDirectionIcon'

type ModeratorInfo = NonNullable<RouterOutput['listings']['moderatorInfo']>
type VoteEntry = ModeratorInfo['votes'][number]

interface Props {
  vote: VoteEntry
}

export function VoteRow(props: Props) {
  const isNullified = props.vote.nullifiedAt !== null

  return (
    <tr className={cn('border-b last:border-b-0', isNullified && 'opacity-60')}>
      <td className="py-2 pr-3">
        <VoteDirectionIcon value={props.vote.value} />
      </td>
      <td className="py-2 pr-3">
        <AdminUserLink userId={props.vote.user.id} name={props.vote.user.name} />
      </td>
      <td className="py-2 pr-3">
        <TrustLevelBadge trustScore={props.vote.user.trustScore} size="sm" />
      </td>
      <td className="py-2 pr-3 text-soft">
        <LocalizedDate date={props.vote.createdAt} format="timeAgo" />
      </td>
      <td className="py-2">
        {isNullified && (
          <Badge variant="warning" size="sm">
            Nullified
          </Badge>
        )}
      </td>
    </tr>
  )
}
