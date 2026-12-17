import { type Prisma } from '@orm/client'

const NAMED_SELECT = { id: true, name: true } as const

export const REPORT_GAME_SELECT = {
  id: true,
  title: true,
  imageUrl: true,
  boxartUrl: true,
  bannerUrl: true,
  system: { select: { id: true, name: true, key: true } },
} satisfies Prisma.GameSelect

export const REPORT_EMULATOR_SELECT = {
  id: true,
  name: true,
  logo: true,
} satisfies Prisma.EmulatorSelect

export const REPORT_PERFORMANCE_SELECT = {
  id: true,
  label: true,
  rank: true,
  description: true,
} satisfies Prisma.PerformanceScaleSelect

export const REPORT_DEVICE_SELECT = {
  id: true,
  modelName: true,
  brand: { select: NAMED_SELECT },
  soc: { select: NAMED_SELECT },
} satisfies Prisma.DeviceSelect

export const PC_HARDWARE_SELECT = {
  id: true,
  modelName: true,
  brand: { select: NAMED_SELECT },
} satisfies Prisma.CpuSelect & Prisma.GpuSelect

export const REPORT_CUSTOM_FIELD_VALUE_SELECT = {
  id: true,
  value: true,
  customFieldDefinition: {
    select: {
      id: true,
      name: true,
      label: true,
      type: true,
      options: true,
      defaultValue: true,
      rangeUnit: true,
      rangeDecimals: true,
      categoryId: true,
      categoryOrder: true,
      displayOrder: true,
      category: { select: { id: true, name: true, displayOrder: true } },
    },
  },
} satisfies Prisma.ListingCustomFieldValueSelect & Prisma.PcListingCustomFieldValueSelect
