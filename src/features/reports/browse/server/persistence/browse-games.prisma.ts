import { REPORT_GAME_SELECT } from '@/features/reports/server/persistence/report.prisma'
import { NOT_WINDOWS_SYSTEM } from '@/features/reports/server/report-list-where'
import { type ListViewer } from '@/features/reports/server/report-visibility.policy'
import { type ListingType } from '@/schemas/common'
import { gameTitleWhere } from '@/server/persistence/game-title.prisma'
import { adultGamesWhere } from '@/server/policies/game-visibility.policy'
import { ApprovalStatus, type Prisma } from '@orm/client'

export const GAME_KEY_SELECT = { id: true, title: true } satisfies Prisma.GameSelect

export const BROWSE_GAME_SELECT = {
  ...REPORT_GAME_SELECT,
  status: true,
} satisfies Prisma.GameSelect

/** Members also see the games they added themselves while those wait for approval. */
export function browseGamesWhere(
  filters: { type: ListingType; systemIds: string[]; title: string; hasReports?: boolean },
  viewer: ListViewer,
): Prisma.GameWhereInput {
  return {
    ...adultGamesWhere(viewer.showNsfw),
    ...gameTitleWhere(filters.title),
    ...(filters.systemIds.length > 0 ? { systemId: { in: filters.systemIds } } : {}),
    ...(filters.hasReports
      ? filters.type === 'pc'
        ? { pcListings: { some: {} } }
        : { listings: { some: {} } }
      : {}),
    ...(filters.type === 'pc' ? { system: NOT_WINDOWS_SYSTEM } : {}),
    OR: [
      { status: ApprovalStatus.APPROVED },
      ...(viewer.id ? [{ status: ApprovalStatus.PENDING, submittedBy: viewer.id }] : []),
    ],
  }
}
