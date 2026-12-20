import { type Prisma } from '@orm/client'

export const CATEGORY_SELECT = {
  id: true,
  emulatorId: true,
  name: true,
  displayOrder: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.CustomFieldCategorySelect

export const CATEGORY_WITH_FIELDS_SELECT = {
  ...CATEGORY_SELECT,
  fields: { orderBy: { categoryOrder: 'asc' } },
} satisfies Prisma.CustomFieldCategorySelect

export const CATEGORY_IDENTITY_SELECT = {
  id: true,
  emulatorId: true,
} satisfies Prisma.CustomFieldCategorySelect

export const CATEGORY_DELETE_SELECT = {
  id: true,
  emulatorId: true,
  _count: { select: { fields: true } },
} satisfies Prisma.CustomFieldCategorySelect

export const CATEGORY_ID_SELECT = { id: true } satisfies Prisma.CustomFieldCategorySelect

export const CATEGORY_DISPLAY_ORDER = {
  displayOrder: 'asc',
} satisfies Prisma.CustomFieldCategoryOrderByWithRelationInput
