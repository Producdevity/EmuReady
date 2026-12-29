import { publicReportsWhere } from '@/features/reports/server/report-visibility.policy'
import { type Prisma } from '@orm'
import { reportCounts } from './report-counts.prisma'

export function mobileGameSelect() {
  return {
    id: true,
    title: true,
    normalizedTitle: true,
    systemId: true,
    imageUrl: true,
    boxartUrl: true,
    bannerUrl: true,
    tgdbGameId: true,
    metadata: true,
    isErotic: true,
    ageRating: true,
    status: true,
    createdAt: true,
    system: { select: { id: true, name: true, key: true } },
    _count: {
      select: reportCounts(publicReportsWhere()),
    },
  } satisfies Prisma.GameSelect
}

export type MobileGame = Prisma.GameGetPayload<{ select: ReturnType<typeof mobileGameSelect> }>
