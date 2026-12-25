import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { AdminErrorState, StatusBadge } from '@/components/admin'
import { Avatar, Badge, ListRow, ListSkeleton, LocalizedDate } from '@/components/ui'
import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
import { FLAG_REASON_NAMES } from '@/features/reports/flag/shared/flag-reasons'
import { api } from '@/lib/api'
import { type TimeRange } from '@/schemas/activity'
import { RecentSection } from './RecentSection'

interface Props {
  period: TimeRange
}

const UNKNOWN_USER = 'Deleted user'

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
        message={activityQuery.error.message}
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

  return (
    <div
      aria-busy={activityQuery.isPlaceholderData}
      className="mt-8 grid grid-cols-1 items-start gap-11 desk:grid-cols-2"
    >
      {permissions.canSeeUsers && (
        <RecentSection
          title={`New users, ${platformStats.newUsersCount.toLocaleString('en')}`}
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
              title={ban.userName ?? UNKNOWN_USER}
              detail={[ban.reason, ban.bannedBy && `by ${ban.bannedBy}`].filter(Boolean).join(', ')}
              leading={<Avatar name={ban.userName} />}
              trailing={
                ban.expiresAt ? (
                  <Badge variant="warning">Temporary</Badge>
                ) : (
                  <Badge variant="danger">Permanent</Badge>
                )
              }
            />
          ))}
        </RecentSection>
      )}
      <RecentSection
        title={`New reports, ${(platformStats.newListingsCount + platformStats.newPcListingsCount).toLocaleString('en')}`}
        viewAllHref={permissions.canSeeUsers ? ADMIN_ROUTES.MANAGE_LISTINGS : '/listings'}
        empty="No new reports in this period"
      >
        {activity.recentListings.map((report) => (
          <ListRow
            key={report.id}
            href={reportHref(report.type, report.id)}
            title={report.gameTitle}
            detail={[
              report.deviceName ??
                report.gpuName ??
                report.cpuName ??
                REPORT_KINDS[report.type].label,
              report.authorName ?? UNKNOWN_USER,
            ].join(', ')}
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
            detail={`${comment.authorName ?? UNKNOWN_USER}, on ${comment.gameTitle}`}
          />
        ))}
      </RecentSection>
      {permissions.canSeeReports && (
        <RecentSection
          title="New flags"
          viewAllHref={ADMIN_ROUTES.REPORTS}
          empty="No flags in this period"
        >
          {activity.recentReports.map((flag) => (
            <ListRow
              key={flag.id}
              href={reportHref(flag.type === 'listing' ? 'handheld' : 'pc', flag.targetId)}
              title={FLAG_REASON_NAMES[flag.reason]}
              detail={[flag.description, `by ${flag.reporterName ?? UNKNOWN_USER}`]
                .filter(Boolean)
                .join(', ')}
              trailing={<StatusBadge status={flag.status} />}
            />
          ))}
        </RecentSection>
      )}
    </div>
  )
}
