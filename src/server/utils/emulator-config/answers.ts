import type { Prisma } from '@orm/client'

export interface CustomFieldAnswer {
  customFieldDefinition: { name: string }
  value: Prisma.JsonValue
}
