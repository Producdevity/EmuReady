import { type Prisma, CustomFieldType } from '@orm/client'

/** Links and long texts differ in every report, so they are no filter. */
export const FILTERABLE_FIELD_WHERE = {
  type: { notIn: [CustomFieldType.URL, CustomFieldType.TEXTAREA] },
} satisfies Prisma.CustomFieldDefinitionWhereInput

export const SETTING_FIELD_SELECT = {
  id: true,
  name: true,
  label: true,
  type: true,
  options: true,
  defaultValue: true,
  rangeUnit: true,
  rangeDecimals: true,
  category: { select: { id: true, name: true } },
} satisfies Prisma.CustomFieldDefinitionSelect

export type SettingFieldRecord = Prisma.CustomFieldDefinitionGetPayload<{
  select: typeof SETTING_FIELD_SELECT
}>
