import { type AdminColumn, type AdminTitleColumn, StatusBadge } from '@/components/admin'
import { EmulatorName } from '@/components/listings/EmulatorName'
import { LocalizedDate, RatingMark } from '@/components/ui'
import { type PerformanceRank } from '@/types/api'
import { type ApprovalStatus } from '@orm'
import { AdminUserLink } from './AdminUserLink'
import { GameCover } from './GameCover'

export interface AdminReport {
  id: string
  status: ApprovalStatus
  createdAt: Date
  game: {
    id: string
    title: string
    boxartUrl: string | null
    bannerUrl: string | null
    imageUrl: string | null
    system: { name: string }
  }
  emulator: { name: string; logo: string | null }
  performance: { label: string; rank: PerformanceRank; description?: string | null }
  author: { id: string; name: string | null } | null
}

export function getGameColumn<TReport extends AdminReport>(
  getHref: (report: TReport) => string,
  getDetail: (report: TReport) => string = (report) => report.game.system.name,
): AdminTitleColumn<TReport> {
  return {
    key: 'game',
    label: 'Game',
    width: 12.5,
    grow: 1.5,
    sortField: 'game.title',
    getTitle: (report) => ({
      title: report.game.title,
      detail: getDetail(report),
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
  width: 8,
  grow: 0.8,
  sortField: 'emulator.name',
  render: (report) => <EmulatorName emulator={report.emulator} />,
}

export const RATING_COLUMN: AdminColumn<AdminReport> = {
  key: 'performance',
  label: 'Rating',
  width: 5.5,
  sortField: 'performance.rank',
  render: (report) => <RatingMark performance={report.performance} />,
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
  width: 5.75,
  sortField: 'status',
  inRow: 'trailing',
  render: (report) => <StatusBadge status={report.status} />,
}

export const CREATED_COLUMN: AdminColumn<AdminReport> = {
  key: 'createdAt',
  label: 'Created',
  width: 6.5,
  sortField: 'createdAt',
  render: (report) => <LocalizedDate date={report.createdAt} format="date" />,
}
