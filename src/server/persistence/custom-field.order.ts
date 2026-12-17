import { type Prisma } from '@orm/client'

/** The order the report forms show fields in: by category, uncategorized last. */
export const CUSTOM_FIELD_FORM_ORDER = [
  { category: { displayOrder: 'asc' } },
  { category: { name: 'asc' } },
  { categoryOrder: 'asc' },
  { displayOrder: 'asc' },
] satisfies Prisma.CustomFieldDefinitionOrderByWithRelationInput[]
