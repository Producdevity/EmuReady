import { type z } from 'zod'
import { type ListEntitlementsSchema } from '@/schemas/entitlementsAdmin'
import { EntitlementSource, Prisma } from '@orm/client'

type EntitlementListInput = z.output<typeof ListEntitlementsSchema>

export const PLAY_CLAIM_SELECT = {
  id: true,
  userId: true,
  status: true,
} satisfies Prisma.EntitlementSelect

export const ENTITLEMENT_OWNER_SELECT = {
  id: true,
  userId: true,
} satisfies Prisma.EntitlementSelect

export const ENTITLEMENT_REFERENCE_SELECT = {
  id: true,
  source: true,
  referenceId: true,
} satisfies Prisma.EntitlementSelect

export const ENTITLEMENT_ID_SELECT = { id: true } satisfies Prisma.EntitlementSelect

export const ENTITLEMENT_WITH_USER_INCLUDE = {
  user: { select: { id: true, email: true, name: true, role: true } },
} satisfies Prisma.EntitlementInclude

export function playOrderClaimsWhere(orderId: string) {
  return {
    source: EntitlementSource.PLAY,
    referenceId: orderId,
  } satisfies Prisma.EntitlementWhereInput
}

export function entitlementAdminListWhere(
  filter: Pick<EntitlementListInput, 'source' | 'status' | 'search'>,
) {
  const conditions: Prisma.EntitlementWhereInput[] = []
  if (filter.source) conditions.push({ source: filter.source })
  if (filter.status) conditions.push({ status: filter.status })
  if (filter.search) {
    conditions.push({
      OR: [
        { referenceId: { contains: filter.search, mode: Prisma.QueryMode.insensitive } },
        { user: { email: { contains: filter.search, mode: Prisma.QueryMode.insensitive } } },
        { user: { name: { contains: filter.search, mode: Prisma.QueryMode.insensitive } } },
      ],
    })
  }
  return conditions.length ? { AND: conditions } : {}
}

export function entitlementAdminListOrderBy(
  sortField: EntitlementListInput['sortField'],
  sortDirection: EntitlementListInput['sortDirection'],
): Prisma.EntitlementOrderByWithRelationInput {
  switch (sortField) {
    case 'revokedAt':
      return { revokedAt: sortDirection }
    case 'source':
      return { source: sortDirection }
    case 'status':
      return { status: sortDirection }
    case 'userEmail':
      return { user: { email: sortDirection } }
    case 'userName':
      return { user: { name: sortDirection } }
    case 'grantedAt':
      return { grantedAt: sortDirection }
  }
}
