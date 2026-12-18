import { EntitlementSource, type Prisma } from '@orm/client'

export const PLAY_CLAIM_SELECT = {
  id: true,
  userId: true,
  status: true,
} satisfies Prisma.EntitlementSelect

export function playOrderClaimsWhere(orderId: string) {
  return {
    source: EntitlementSource.PLAY,
    referenceId: orderId,
  } satisfies Prisma.EntitlementWhereInput
}
