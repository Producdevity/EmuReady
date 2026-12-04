import type { Prisma } from '@orm/client'

export function excludeUserIds(hiddenUserIds: readonly string[]): Prisma.StringFilter | undefined {
  return hiddenUserIds.length > 0 ? { notIn: [...hiddenUserIds] } : undefined
}

// Reports of deleted accounts keep a null authorId. A scalar `notIn` drops NULL rows, the relation
// filter does not. Never spread it next to another NOT; use `andWhere` there.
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
