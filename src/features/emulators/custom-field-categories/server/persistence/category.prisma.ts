import { Prisma } from '@orm/client'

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
  fields: { orderBy: { categoryOrder: Prisma.SortOrder.asc } },
} satisfies Prisma.CustomFieldCategorySelect

export const CATEGORY_IDENTITY_SELECT = {
  id: true,
  emulatorId: true,
} satisfies Prisma.CustomFieldCategorySelect

export const CATEGORY_ID_SELECT = { id: true } satisfies Prisma.CustomFieldCategorySelect

export const CATEGORY_DISPLAY_ORDER = {
  displayOrder: Prisma.SortOrder.asc,
} satisfies Prisma.CustomFieldCategoryOrderByWithRelationInput
