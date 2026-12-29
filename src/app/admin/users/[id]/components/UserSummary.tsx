import { type UserDialogKind } from '@/app/admin/users/components/UserDialog'
import { type AdminUser, type getUserActions } from '@/app/admin/users/user'
import { Button, DetailList, DetailRow, List, ListRow } from '@/components/ui'
import { api } from '@/lib/api'
import { getTrustLevel } from '@/lib/trust/config'
import { formatUserRole } from '@/utils/format'
import { roleIncludesRole } from '@/utils/permission-system'
import { formatCountLabel } from '@/utils/text'
import { Role } from '@orm'
import { UserEntitlements } from './UserEntitlements'

interface Props {
  user: AdminUser
  can: ReturnType<typeof getUserActions>
  onChange: (dialog: UserDialogKind) => void
  onShowTrust: () => void
}

/** What an account is, next to what it did. */
export function UserSummary(props: Props) {
  const { user, can } = props
  const viewer = api.users.me.useQuery().data
  const profile = api.users.getUserById.useQuery({ userId: user.id }).data
  const flags = api.listingReports.getUserReportStats.useQuery({ userId: user.id })
  const badgeNames = profile?.userBadges.map((held) => held.badge.name)

  return (
    <div className="space-y-6">
      <List>
        <ListRow
          title="Role"
          detail={formatUserRole(user.role)}
          trailing={
            can.canChangeRole && (
              <Button
                variant="secondary"
                size="sm"
                aria-label="Change role"
                onClick={() => props.onChange('role')}
              >
                Change
              </Button>
            )
          }
        />
        <ListRow
          title="Trust"
          detail={`${getTrustLevel(user.trustScore).name}, ${user.trustScore.toLocaleString('en')}`}
          trailing={
            roleIncludesRole(viewer?.role, Role.SUPER_ADMIN) && (
              <Button
                variant="secondary"
                size="sm"
                aria-label="Change trust"
                onClick={props.onShowTrust}
              >
                Change
              </Button>
            )
          }
        />
        <ListRow
          title="Badges"
          detail={badgeNames?.join(', ') || 'None'}
          trailing={
            can.canChangeBadges && (
              <Button
                variant="secondary"
                size="sm"
                aria-label="Change badges"
                onClick={() => props.onChange('badges')}
              >
                Change
              </Button>
            )
          }
        />
      </List>
      {roleIncludesRole(viewer?.role, Role.ADMIN) && <UserEntitlements user={user} />}
      <DetailList>
        <DetailRow label="Reports">{user._count.listings.toLocaleString('en')}</DetailRow>
        <DetailRow label="Comments">{user._count.comments.toLocaleString('en')}</DetailRow>
        <DetailRow label="Votes">{user._count.votes.toLocaleString('en')}</DetailRow>
        <DetailRow label="Flags">
          {flags.data
            ? flags.data.totalReports > 0
              ? `${flags.data.totalReports.toLocaleString('en')} on ${formatCountLabel('report', flags.data.reportedListingsCount)}`
              : '0'
            : flags.error
              ? 'Could not be loaded'
              : '...'}
        </DetailRow>
        {user._count.followers != null && (
          <DetailRow label="Followers">{user._count.followers.toLocaleString('en')}</DetailRow>
        )}
        {user._count.following != null && (
          <DetailRow label="Following">{user._count.following.toLocaleString('en')}</DetailRow>
        )}
      </DetailList>
    </div>
  )
}
