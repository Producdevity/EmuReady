import type { Prisma } from '@orm/client'

export function excludeUserIds(hiddenUserIds: readonly string[]): Prisma.StringFilter | undefined {
  return hiddenUserIds.length > 0 ? { notIn: [...hiddenUserIds] } : undefined
}

// Relation filter, not a scalar `authorId notIn`: `notIn` also drops rows with a NULL authorId, which
// master allows for reports of deleted accounts. Never spread it next to another NOT; use `andWhere`.
export function hiddenAuthorsWhere(
  hiddenUserIds: readonly string[],
): { NOT: { author: Prisma.UserWhereInput } } | undefined {
  if (hiddenUserIds.length === 0) return undefined
  return { NOT: { author: { id: { in: [...hiddenUserIds] } } } }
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
