import { Check, Flag, Gamepad2, Monitor } from 'lucide-react'
import { type AdminViewer } from '@/app/admin/config/menu'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { List, Section } from '@/components/ui'
import { api } from '@/lib/api'
import { REVIEW_RISK_FILTERS } from '@/schemas/submissionRisk'
import { hasPermission, PERMISSIONS, roleIncludesRole } from '@/utils/permission-system'
import { Prisma, ReportStatus, Role } from '@orm'
import { WaitingRow } from './WaitingRow'

interface Props {
  viewer: AdminViewer
}

const OLDEST = {
  page: 1,
  limit: 1,
  sortField: 'createdAt',
  sortDirection: Prisma.SortOrder.asc,
} as const
const WITH_RISK = { page: 1, limit: 1, riskFilter: REVIEW_RISK_FILTERS.RISKY } as const
const PENDING_FLAGS = { ...OLDEST, status: ReportStatus.PENDING } as const

function getOldestReport(
  report: { createdAt: Date; author: { name: string | null } | null } | undefined,
) {
  return report && { createdAt: report.createdAt, user: report.author }
}

export function WaitingForReview(props: Props) {
  const { role, permissions } = props.viewer
  const isStaff = roleIncludesRole(role, Role.MODERATOR)
  const canApproveGames = hasPermission(permissions, PERMISSIONS.APPROVE_GAMES)
  const canSeeFlags = hasPermission(permissions, PERMISSIONS.VIEW_USER_BANS)

  const handheld = api.listings.getPending.useQuery(OLDEST)
  const handheldRisk = api.listings.getPending.useQuery(WITH_RISK, { enabled: isStaff })
  const pc = api.pcListings.getPending.useQuery(OLDEST)
  const pcRisk = api.pcListings.getPending.useQuery(WITH_RISK, { enabled: isStaff })
  const games = api.games.getPendingGames.useQuery(
    { ...OLDEST, sortField: 'submittedAt' },
    { enabled: canApproveGames },
  )
  const handheldFlags = api.listingReports.get.useQuery(PENDING_FLAGS, { enabled: canSeeFlags })
  const pcFlags = api.pcListingReports.get.useQuery(PENDING_FLAGS, { enabled: canSeeFlags })
  const oldestFlag = [handheldFlags.data?.reports[0], pcFlags.data?.reports[0]]
    .flatMap((flag) => flag ?? [])
    .toSorted((a, b) => a.createdAt.getTime() - b.createdAt.getTime())[0]
  const oldestGame = games.data?.games[0]

  return (
    <Section title="Waiting for review">
      <List>
        <WaitingRow
          href={ADMIN_ROUTES.LISTING_APPROVALS}
          title="Handheld approvals"
          icon={Check}
          count={handheld.data?.pagination.total}
          oldest={getOldestReport(handheld.data?.listings[0])}
          riskCount={handheldRisk.data?.pagination.total}
          hasError={Boolean(handheld.error)}
        />
        <WaitingRow
          href={ADMIN_ROUTES.PC_LISTING_APPROVALS}
          title="PC approvals"
          icon={Monitor}
          count={pc.data?.pagination.total}
          oldest={getOldestReport(pc.data?.pcListings[0])}
          riskCount={pcRisk.data?.pagination.total}
          hasError={Boolean(pc.error)}
        />
        {canApproveGames && (
          <WaitingRow
            href={ADMIN_ROUTES.GAME_APPROVALS}
            title="Game approvals"
            icon={Gamepad2}
            count={games.data?.pagination.total}
            oldest={oldestGame && { createdAt: oldestGame.submittedAt, user: oldestGame.submitter }}
            hasError={Boolean(games.error)}
          />
        )}
        {canSeeFlags && (
          <WaitingRow
            href={ADMIN_ROUTES.REPORTS}
            title="Flagged reports"
            icon={Flag}
            count={
              handheldFlags.data &&
              pcFlags.data &&
              handheldFlags.data.pagination.total + pcFlags.data.pagination.total
            }
            oldest={oldestFlag && { createdAt: oldestFlag.createdAt, user: oldestFlag.reportedBy }}
            hasError={Boolean(handheldFlags.error ?? pcFlags.error)}
          />
        )}
      </List>
    </Section>
  )
}
