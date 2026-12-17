import { type Prisma } from '@orm/client'

export const CUSTOM_FIELD_SELECT = {
  id: true,
  emulatorId: true,
  categoryId: true,
  name: true,
  label: true,
  type: true,
  options: true,
  defaultValue: true,
  placeholder: true,
  rangeMin: true,
  rangeMax: true,
  rangeUnit: true,
  rangeDecimals: true,
  isRequired: true,
  displayOrder: true,
  categoryOrder: true,
  emulator: { select: { name: true } },
  category: { select: { id: true, name: true, displayOrder: true } },
} satisfies Prisma.CustomFieldDefinitionSelect

export const MOBILE_CUSTOM_FIELD_SELECT = {
  id: true,
  emulatorId: true,
  categoryId: true,
  name: true,
  label: true,
  type: true,
  options: true,
  defaultValue: true,
  placeholder: true,
  rangeMin: true,
  rangeMax: true,
  rangeUnit: true,
  rangeDecimals: true,
  isRequired: true,
  displayOrder: true,
  categoryOrder: true,
  createdAt: true,
  updatedAt: true,
  emulator: { select: { id: true, name: true } },
  category: {
    select: {
      id: true,
      emulatorId: true,
      name: true,
      displayOrder: true,
      createdAt: true,
      updatedAt: true,
    },
  },
} satisfies Prisma.CustomFieldDefinitionSelect

export const MANAGED_CUSTOM_FIELD_SELECT = {
  ...CUSTOM_FIELD_SELECT,
  emulator: {
    select: { name: true, verifiedDevelopers: { select: { userId: true } } },
  },
  _count: { select: { listingValues: true, pcListingValues: true } },
} satisfies Prisma.CustomFieldDefinitionSelect

export const CUSTOM_FIELD_LAYOUT_SELECT = {
  verifiedDevelopers: { select: { userId: true } },
  customFieldCategories: { select: { id: true } },
  customFieldDefinitions: {
    select: { id: true, categoryId: true, displayOrder: true, categoryOrder: true },
  },
} satisfies Prisma.EmulatorSelect

export type CustomFieldRecord = Prisma.CustomFieldDefinitionGetPayload<{
  select: typeof CUSTOM_FIELD_SELECT
}>

export type ManagedCustomFieldRecord = Prisma.CustomFieldDefinitionGetPayload<{
  select: typeof MANAGED_CUSTOM_FIELD_SELECT
}>

export type CustomFieldLayoutRecord = Prisma.EmulatorGetPayload<{
  select: typeof CUSTOM_FIELD_LAYOUT_SELECT
}>

/** The order the report forms show fields in: by category, uncategorized last. */
export const CUSTOM_FIELD_FORM_ORDER = [
  { category: { displayOrder: 'asc' } },
  { category: { name: 'asc' } },
  { categoryOrder: 'asc' },
  { displayOrder: 'asc' },
] satisfies Prisma.CustomFieldDefinitionOrderByWithRelationInput[]
