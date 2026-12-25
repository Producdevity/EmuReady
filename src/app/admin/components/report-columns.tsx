import { type AdminColumn, type AdminTitleColumn, StatusBadge } from '@/components/admin'
import { LocalizedDate, PerformanceBadge } from '@/components/ui'
import { type PerformanceRank } from '@/types/api'
import { type ApprovalStatus } from '@orm'
import { AdminUserLink } from './AdminUserLink'
import { GameCover } from './GameCover'

export interface AdminReport {
  id: string
  status: ApprovalStatus
  createdAt: Date
  game: {
    title: string
    boxartUrl: string | null
    bannerUrl: string | null
    imageUrl: string | null
    system: { name: string }
  }
  emulator: { name: string }
  performance: { label: string; rank: PerformanceRank; description?: string | null }
  author: { id: string; name: string | null } | null
}

export function getGameColumn<TReport extends AdminReport>(
  getHref: (report: TReport) => string,
): AdminTitleColumn<TReport> {
  return {
    key: 'game',
    label: 'Game',
    width: 13,
    grow: 1.5,
    sortField: 'game.title',
    getTitle: (report) => ({
      title: report.game.title,
      detail: report.game.system.name,
      leading: <GameCover game={report.game} />,
      href: getHref(report),
    }),
  }
}

export const SYSTEM_COLUMN: AdminColumn<AdminReport> = {
  key: 'system',
  label: 'System',
  width: 8,
  grow: 0.7,
  sortField: 'game.system.name',
  isOptional: true,
  render: (report) => report.game.system.name,
}

export const EMULATOR_COLUMN: AdminColumn<AdminReport> = {
  key: 'emulator',
  label: 'Emulator',
  width: 7,
  grow: 0.8,
  sortField: 'emulator.name',
  render: (report) => report.emulator.name,
}

export const RATING_COLUMN: AdminColumn<AdminReport> = {
  key: 'performance',
  label: 'Rating',
  width: 7,
  sortField: 'performance.rank',
  render: (report) => (
    <PerformanceBadge
      rank={report.performance.rank}
      label={report.performance.label}
      description={report.performance.description}
      className="justify-start"
    />
  ),
}

export const USER_COLUMN: AdminColumn<AdminReport> = {
  key: 'author',
  label: 'User',
  width: 7,
  grow: 0.7,
  sortField: 'author.name',
  render: (report) => <AdminUserLink user={report.author} />,
}

export const STATUS_COLUMN: AdminColumn<AdminReport> = {
  key: 'status',
  label: 'Status',
  width: 6.5,
  sortField: 'status',
  inRow: 'trailing',
  render: (report) => <StatusBadge status={report.status} />,
}

export const CREATED_COLUMN: AdminColumn<AdminReport> = {
  key: 'createdAt',
  label: 'Created',
  width: 7,
  sortField: 'createdAt',
  render: (report) => <LocalizedDate date={report.createdAt} format="date" />,
}
