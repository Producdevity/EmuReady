import { hasRolePermission } from '@/utils/permissions'
import { type Prisma, type PrismaClient, Role } from '@orm/client'

export function buildShadowBanFilter(
  userRole?: Role | null,
  userId?: string | null,
): Prisma.UserWhereInput | undefined {
  if (userRole && hasRolePermission(userRole, Role.MODERATOR)) {
    return undefined
  }

  const visibleAuthorFilter: Prisma.UserWhereInput = {
    userBans: {
      none: {
        isActive: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
    },
  }

  if (!userId) return visibleAuthorFilter

  return {
    OR: [{ id: userId }, visibleAuthorFilter],
  }
}

type SearchCondition = Record<string, unknown>

export function buildSearchFilter(
  searchTerm: string | null | undefined,
  fields: string[],
): SearchCondition[] | undefined {
  if (!searchTerm?.trim()) return undefined

  const trimmedSearch = searchTerm.trim()
  const searchConditions: SearchCondition[] = []

  if (trimmedSearch.includes(' ')) {
    const words = trimmedSearch.split(/\s+/).filter((word) => word.length >= 2)

    fields.forEach((field) => {
      const condition = {
        AND: words.map((word) => createNestedContains(field, word)),
      }
      searchConditions.push(condition)
    })
  } else {
    fields.forEach((field) => {
      searchConditions.push(createNestedContains(field, trimmedSearch))
    })
  }

  return searchConditions.length > 0 ? searchConditions : undefined
}

/** Prisma passes `contains` to LIKE unescaped, so `%`, `_` and `\` would act as wildcards. */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&')
}

function createNestedContains(field: string, value: string): SearchCondition {
  const parts = field.split('.')
  let condition: Record<string, unknown> = {
    contains: escapeLikePattern(value),
    mode: 'insensitive',
  }

  for (let i = parts.length - 1; i >= 0; i--) {
    condition = { [parts[i]]: condition }
  }

  return condition
}

export function buildNsfwFilter(
  showNsfw: boolean | null = false,
  fieldName = 'isErotic',
): Record<string, boolean> | undefined {
  return showNsfw === true ? undefined : { [fieldName]: false }
}

export function buildArrayFilter<T>(
  values: T[] | undefined | null,
  fieldName: string,
): Record<string, { in: T[] }> | undefined {
  return !values || values.length === 0 ? undefined : { [fieldName]: { in: values } }
}

export async function isUserBanned(
  prisma: PrismaClient | Prisma.TransactionClient,
  userId: string,
): Promise<boolean> {
  const activeBan = await prisma.userBan.findFirst({
    where: {
      userId,
      isActive: true,
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
    select: { id: true },
  })
  return activeBan !== null
}
