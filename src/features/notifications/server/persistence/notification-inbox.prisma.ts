import { TYPES_NAMING_ACTOR } from '@/features/notifications/shared/notification-types'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { activeBanWhere } from '@/server/persistence/user-bans.prisma'
import { type USER_PUBLIC_IDENTITY_SELECT } from '@/server/persistence/user.prisma'
import { type NotificationCategory, Prisma } from '@orm'

export interface InboxFilter {
  isRead?: boolean
  category?: NotificationCategory
  search?: string
}

export const NOTIFICATION_INBOX_SELECT = {
  id: true,
  type: true,
  category: true,
  params: true,
  eventCount: true,
  lastEventAt: true,
  title: true,
  message: true,
  actionUrl: true,
  metadata: true,
  isRead: true,
} satisfies Prisma.NotificationSelect

export type NotificationInboxRecord = Prisma.NotificationGetPayload<{
  select: typeof NOTIFICATION_INBOX_SELECT
}> & {
  latestActor: Prisma.UserGetPayload<{ select: typeof USER_PUBLIC_IDENTITY_SELECT }> | null
  actorCount: number
}

export const NOTIFICATION_GAME_SELECT = {
  id: true,
  title: true,
  boxartUrl: true,
  bannerUrl: true,
  imageUrl: true,
} satisfies Prisma.GameSelect

export const NOTIFICATION_COMMENT_SELECT = {
  id: true,
  content: true,
} satisfies Prisma.CommentSelect & Prisma.PcListingCommentSelect

/** Comments the reader also sees on the page of the report. */
export function visibleCommentWhere(readerId: string) {
  return {
    ...NOT_DELETED,
    user: {
      userBans: { none: activeBanWhere() },
      blocksCreated: { none: { blockedId: readerId } },
      blocksReceived: { none: { blockerId: readerId } },
    },
  }
}

const SEARCHED_PARAMS = [
  ['report', 'gameTitle'],
  ['report', 'hardware'],
  ['report', 'emulator'],
  ['target', 'name'],
  ['gameTitle'],
  ['title'],
  ['message'],
]

export function notificationInboxWhere(
  userId: string,
  filter: InboxFilter,
): Prisma.NotificationWhereInput {
  const { isRead, category, search } = filter
  const contains = { contains: search, mode: Prisma.QueryMode.insensitive }
  return {
    userId,
    ...(isRead === undefined ? {} : { isRead }),
    ...(category === undefined ? {} : { category }),
    ...(search
      ? {
          OR: [
            { title: contains },
            { message: contains },
            {
              type: { in: [...TYPES_NAMING_ACTOR] },
              actors: { some: { user: { name: contains } } },
            },
            ...SEARCHED_PARAMS.map((path) => ({
              params: { path, string_contains: search, mode: Prisma.QueryMode.insensitive },
            })),
          ],
        }
      : {}),
  }
}

export const NOTIFICATION_INBOX_ORDER = [
  { lastEventAt: Prisma.SortOrder.desc },
  { id: Prisma.SortOrder.desc },
] satisfies Prisma.NotificationOrderByWithRelationInput[]
