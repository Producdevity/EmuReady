import { USER_PUBLIC_IDENTITY_SELECT } from '@/server/persistence/user.selects'
import { type Prisma } from '@orm/client'

export const REPORT_LIST_DEVELOPER_VERIFICATIONS = {
  include: { developer: { select: { id: true, name: true } } },
} as const

export function moderatorReportAuthorSelect() {
  return {
    ...USER_PUBLIC_IDENTITY_SELECT,
    userBans: {
      where: {
        isActive: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      select: { id: true, reason: true, bannedAt: true, expiresAt: true },
    },
  } satisfies Prisma.UserSelect
}
