import type { Prisma } from '@orm/client'

export type CustomFieldAnswer = Prisma.ListingCustomFieldValueGetPayload<{
  select: { value: true; customFieldDefinition: { select: { name: true } } }
}>
