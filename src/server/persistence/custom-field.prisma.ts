import { Prisma } from '@orm/client'

/** The order the report forms show fields in: by category, uncategorized last. */
export const CUSTOM_FIELD_FORM_ORDER = [
  { category: { displayOrder: Prisma.SortOrder.asc } },
  { category: { name: Prisma.SortOrder.asc } },
  { categoryOrder: Prisma.SortOrder.asc },
  { displayOrder: Prisma.SortOrder.asc },
] satisfies Prisma.CustomFieldDefinitionOrderByWithRelationInput[]
