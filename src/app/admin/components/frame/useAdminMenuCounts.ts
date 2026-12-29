import { useDecisionQueues, usePendingCount } from '@/app/admin/components/queue'
import { type AdminCountKey, type AdminViewer } from '@/app/admin/config/menu'
import { CACHE_DURATIONS, POLLING_INTERVALS } from '@/data/constants'
import { api } from '@/lib/api'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm'

const LIVE = {
  refetchInterval: POLLING_INTERVALS.SHORT,
  staleTime: CACHE_DURATIONS.VERY_SHORT,
  refetchOnMount: true,
  refetchOnWindowFocus: true,
} as const

/** Developers only count the reports of their own emulators. */
export function useAdminMenuCounts(viewer: AdminViewer): Partial<Record<AdminCountKey, number>> {
  const isDeveloper = viewer.role === Role.DEVELOPER
  const staff = {
    ...LIVE,
    enabled: !isDeveloper && hasPermission(viewer.permissions, PERMISSIONS.VIEW_STATISTICS),
  }
  const developer = { ...LIVE, enabled: isDeveloper }

  const games = api.games.stats.useQuery(undefined, staff)
  const handheld = api.listings.stats.useQuery(undefined, staff)
  const pc = api.pcListings.stats.useQuery(undefined, staff)
  const handheldFlags = api.listingReports.stats.useQuery(undefined, staff)
  const pcFlags = api.pcListingReports.stats.useQuery(undefined, staff)
  const users = api.userFlags.countOpen.useQuery(undefined, staff)
  const ownHandheld = api.listings.getPending.useQuery({ page: 1, limit: 1 }, developer)
  const ownPc = api.pcListings.getPending.useQuery({ page: 1, limit: 1 }, developer)

  const queues = useDecisionQueues()
  const pendingHandheld = usePendingCount(
    queues.handheld,
    isDeveloper
      ? { ...ownHandheld, count: ownHandheld.data?.pagination.total }
      : { ...handheld, count: handheld.data?.pending },
  )
  const pendingPc = usePendingCount(
    queues.pc,
    isDeveloper
      ? { ...ownPc, count: ownPc.data?.pagination.total }
      : { ...pc, count: pc.data?.pending },
  )
  const pendingGames = usePendingCount(queues.games, { ...games, count: games.data?.pending })

  return {
    handheldApprovals: pendingHandheld,
    pcApprovals: pendingPc,
    gameApprovals: pendingGames,
    flags:
      handheldFlags.data && pcFlags.data && users.data !== undefined
        ? handheldFlags.data.pending +
          handheldFlags.data.underReview +
          pcFlags.data.pending +
          pcFlags.data.underReview +
          users.data
        : undefined,
  }
}
