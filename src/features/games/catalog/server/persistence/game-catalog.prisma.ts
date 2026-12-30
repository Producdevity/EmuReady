import { buildOrderBy } from '@/server/utils/pagination'
import { buildSearchFilter } from '@/server/utils/query-builders'
import { ApprovalStatus, Prisma, type Game } from '@orm/client'

export const GAME_UPDATE_SELECT = {
  id: true,
  title: true,
  systemId: true,
  imageUrl: true,
  boxartUrl: true,
  bannerUrl: true,
  isErotic: true,
} satisfies Prisma.GameSelect

export const GAME_FOR_UPDATE_SELECT = {
  title: true,
  systemId: true,
  isErotic: true,
  status: true,
  submittedBy: true,
  system: { select: { name: true } },
} satisfies Prisma.GameSelect

export const GAME_CONFLICT_SELECT = {
  id: true,
  system: { select: { name: true } },
} satisfies Prisma.GameSelect

export const GAME_ID_SELECT = { id: true } satisfies Prisma.GameSelect

export const GAME_DELETE_GUARD_SELECT = {
  id: true,
  _count: { select: { listings: true, pcListings: true } },
} satisfies Prisma.GameSelect

export const GAME_STATUS_SELECT = { id: true, status: true } satisfies Prisma.GameSelect

export const GAME_TGDB_LOOKUP_SELECT = {
  id: true,
  tgdbGameId: true,
  metadata: true,
  title: true,
  system: { select: { name: true } },
} satisfies Prisma.GameSelect

export const GAME_NAME_LOOKUP_SELECT = {
  id: true,
  title: true,
  systemId: true,
} satisfies Prisma.GameSelect

export const PENDING_GAME_SELECT = {
  id: true,
  title: true,
  imageUrl: true,
  boxartUrl: true,
  bannerUrl: true,
  tgdbGameId: true,
  metadata: true,
  isErotic: true,
  status: true,
  submittedAt: true,
  system: { select: { id: true, name: true, key: true, tgdbPlatformId: true } },
  submitter: { select: { id: true, name: true, email: true, profileImage: true } },
} satisfies Prisma.GameSelect

export const SYSTEM_NAME_SELECT = { id: true, name: true } satisfies Prisma.SystemSelect

export const SYSTEM_KEY_SELECT = {
  ...SYSTEM_NAME_SELECT,
  key: true,
} satisfies Prisma.SystemSelect

export type GameTitleIdentity = Pick<Game, 'title' | 'systemId'>

// Reads the id out of metadata.tgdbId as well, for games stored before tgdbGameId existed.
export function gamesByTgdbIdsWhere(tgdbGameIds: number[]): Prisma.GameWhereInput {
  return {
    OR: [
      { tgdbGameId: { in: tgdbGameIds } },
      ...tgdbGameIds.map((id) => ({ metadata: { path: ['tgdbId'], equals: id } })),
    ],
  }
}

export type GameNameLookupViewer =
  { scope: 'all' } | { scope: 'approved-or-own-pending'; userId: string } | { scope: 'approved' }

export function gamesByTitleAndSystemWhere(
  games: GameTitleIdentity[],
  viewer: GameNameLookupViewer,
): Prisma.GameWhereInput {
  const identity = { OR: games.map((game) => ({ title: game.title, systemId: game.systemId })) }

  switch (viewer.scope) {
    case 'all':
      return identity
    case 'approved-or-own-pending':
      return {
        ...identity,
        AND: {
          OR: [
            { status: ApprovalStatus.APPROVED },
            { status: ApprovalStatus.PENDING, submittedBy: viewer.userId },
          ],
        },
      }
    case 'approved':
      return { ...identity, status: ApprovalStatus.APPROVED }
  }
}

export function pendingGamesWhere(search: string | undefined): Prisma.GameWhereInput {
  const searchConditions = buildSearchFilter(search, ['title', 'system.name', 'submitter.name'])
  return { status: ApprovalStatus.PENDING, ...(searchConditions ? { OR: searchConditions } : {}) }
}

export function pendingGamesOrderBy(sortField?: string, sortDirection?: Prisma.SortOrder) {
  return buildOrderBy<Prisma.GameOrderByWithRelationInput>(
    {
      title: (direction) => ({ title: direction }),
      submittedAt: (direction) => ({ submittedAt: direction }),
      'system.name': (direction) => ({ system: { name: direction } }),
    },
    sortField,
    sortDirection,
    { submittedAt: Prisma.SortOrder.desc },
  )
}
