import type { Prisma } from '@orm/client'

export function excludeUserIds(hiddenUserIds: readonly string[]): Prisma.StringFilter | undefined {
  return hiddenUserIds.length > 0 ? { notIn: [...hiddenUserIds] } : undefined
}

export function hiddenAuthorsWhere(
  hiddenUserIds: readonly string[],
): { authorId: Prisma.StringFilter } | undefined {
  const filter = excludeUserIds(hiddenUserIds)
  return filter ? { authorId: filter } : undefined
}

export function andWhere<Where extends { AND?: Where | Where[] }>(
  where: Where,
  condition: Where | undefined,
): Where {
  if (!condition) return where
  const existing = where.AND === undefined ? [] : Array.isArray(where.AND) ? where.AND : [where.AND]
  return { ...where, AND: [...existing, condition] }
}

export function blockBetweenWhere(
  userId: string,
  otherUserIds: readonly string[],
): Prisma.UserBlockWhereInput {
  return {
    OR: [
      { blockerId: userId, blockedId: { in: [...otherUserIds] } },
      { blockedId: userId, blockerId: { in: [...otherUserIds] } },
    ],
  }
}
