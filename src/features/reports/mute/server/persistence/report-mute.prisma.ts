import { type Prisma, ReportStatus } from '@orm/client'

/** The viewer's own ties to a report: each one can bring them notifications about it. */
export function reportMuteSelect(userId: string) {
  return {
    authorId: true,
    comments: { where: { userId, deletedAt: null }, select: { id: true }, take: 1 },
    reports: {
      where: {
        reportedById: userId,
        status: { in: [ReportStatus.PENDING, ReportStatus.UNDER_REVIEW] },
      },
      select: { id: true },
      take: 1,
    },
    notificationPrefs: { where: { userId }, select: { isEnabled: true } },
  } satisfies Prisma.ListingSelect & Prisma.PcListingSelect
}

export type ReportMuteRecord = Prisma.ListingGetPayload<{
  select: ReturnType<typeof reportMuteSelect>
}>
