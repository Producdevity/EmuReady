import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { formatChange } from '@/app/admin/dashboard/format-change'
import { AdminErrorState, StatusBadge } from '@/components/admin'
import { Avatar, Badge, ListRow, ListSkeleton, LocalizedDate } from '@/components/ui'
import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
import { FLAG_REASON_NAMES } from '@/features/reports/flag/shared/flag-reasons'
import { api } from '@/lib/api'
import { type TimeRange } from '@/schemas/activity'
import { formatCountLabel } from '@/utils/text'
import { RecentSection } from './RecentSection'

interface Props {
  period: TimeRange
}

const BEFORE: Record<TimeRange, string> = {
  '24h': 'the 24 hours before',
  '48h': 'the 48 hours before',
  '7d': 'the 7 days before',
}
const UNNAMED_USER = 'Unnamed user'

export function RecentActivity(props: Props) {
  const { period } = props
  const activityQuery = api.activity.dashboard.useQuery(
    {
      usersTimeRange: period,
      listingsTimeRange: period,
      commentsTimeRange: period,
      reportsTimeRange: period,
      bansTimeRange: period,
      statsTimeRange: period,
    },
    { placeholderData: (previous) => previous, refetchOnWindowFocus: false },
  )
  const activity = activityQuery.data

  if (activityQuery.error && !activity) {
    return (
      <AdminErrorState
        title="Recent activity could not be loaded"
        error={activityQuery.error}
        onRetry={() => void activityQuery.refetch()}
      />
    )
  }
  if (!activity) {
    return (
      <div className="mt-8">
        <ListSkeleton rows={5} />
      </div>
    )
  }

  const { permissions, platformStats } = activity
  const before = BEFORE[period]

  return (
    <div
      aria-busy={activityQuery.isPlaceholderData}
      className="mt-8 grid grid-cols-1 items-start gap-11 xl:grid-cols-2"
    >
      {permissions.canSeeUsers && (
        <RecentSection
          title={`New users, ${platformStats.newUsersCount.toLocaleString('en')}`}
          note={`${formatChange(platformStats.newUsersChange)} compared with ${before}`}
          viewAllHref={ADMIN_ROUTES.USERS}
          empty="No new users in this period"
        >
          {activity.recentUsers.map((user) => (
            <ListRow
              key={user.id}
              href={`${ADMIN_ROUTES.USERS}/${user.id}`}
              title={user.name ?? user.email}
              detail={<LocalizedDate date={user.createdAt} format="timeAgo" />}
              leading={<Avatar name={user.name ?? user.email} src={user.profileImage} />}
            />
          ))}
        </RecentSection>
      )}
      {permissions.canSeeBans && (
        <RecentSection
          title="New bans"
          viewAllHref={ADMIN_ROUTES.USER_BANS}
          empty="No bans in this period"
        >
          {activity.recentBans.map((ban) => (
            <ListRow
              key={ban.id}
              href={`${ADMIN_ROUTES.USERS}/${ban.userId}`}
              title={ban.userName ?? UNNAMED_USER}
              detail={
                <>
                  {[ban.reason, ban.bannedBy && `by ${ban.bannedBy}`].filter(Boolean).join(', ')}
                  {', '}
                  <LocalizedDate date={ban.createdAt} format="timeAgo" />
                </>
              }
              leading={<Avatar name={ban.userName} />}
              trailing={
                ban.expiresAt ? (
                  <Badge state="waiting">Temporary</Badge>
                ) : (
                  <Badge state="bad">Permanent</Badge>
                )
              }
            />
          ))}
        </RecentSection>
      )}
      <RecentSection
        title={`New reports, ${(platformStats.newListingsCount + platformStats.newPcListingsCount).toLocaleString('en')}`}
        note={`Handheld ${platformStats.newListingsCount.toLocaleString('en')} (${formatChange(platformStats.newListingsChange)}), PC ${platformStats.newPcListingsCount.toLocaleString('en')} (${formatChange(platformStats.newPcListingsChange)}), compared with ${before}`}
        viewAllHref={permissions.canSeeUsers ? ADMIN_ROUTES.MANAGE_LISTINGS : '/listings'}
        empty="No new reports in this period"
      >
        {activity.recentListings.map((report) => (
          <ListRow
            key={report.id}
            href={reportHref(report.type, report.id)}
            title={report.gameTitle}
            detail={
              <>
                {[
                  report.deviceName ??
                    ([report.cpuName, report.gpuName].filter(Boolean).join(' / ') ||
                      REPORT_KINDS[report.type].label),
                  report.authorName ?? (report.authorId ? UNNAMED_USER : 'Deleted user'),
                ].join(', ')}
                {', '}
                <LocalizedDate date={report.createdAt} format="timeAgo" />
              </>
            }
            trailing={<StatusBadge status={report.status} />}
          />
        ))}
      </RecentSection>
      <RecentSection title="New comments" empty="No comments in this period">
        {activity.recentComments.map((comment) => (
          <ListRow
            key={comment.id}
            href={reportHref(comment.listingType, comment.listingId)}
            title={comment.content}
            detail={
              <>
                {`${comment.authorName ?? UNNAMED_USER}, on ${comment.gameTitle}, `}
                <LocalizedDate date={comment.createdAt} format="timeAgo" />
              </>
            }
          />
        ))}
      </RecentSection>
      {permissions.canSeeReports && (
        <RecentSection
          title="New flags"
          note={formatCountLabel('open report flag', platformStats.activeReportsCount)}
          viewAllHref={ADMIN_ROUTES.REPORTS}
          empty="No flags in this period"
        >
          {activity.recentReports.map((flag) => (
            <ListRow
              key={flag.id}
              href={reportHref(flag.type === 'listing' ? 'handheld' : 'pc', flag.targetId)}
              title={FLAG_REASON_NAMES[flag.reason]}
              detail={
                <>
                  {[flag.description, `by ${flag.reporterName ?? UNNAMED_USER}`]
                    .filter(Boolean)
                    .join(', ')}
                  {', '}
                  <LocalizedDate date={flag.createdAt} format="timeAgo" />
                </>
              }
              trailing={<StatusBadge status={flag.status} />}
            />
          ))}
        </RecentSection>
      )}
    </div>
  )
}
