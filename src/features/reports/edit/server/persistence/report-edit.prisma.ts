import {
  PC_HARDWARE_SELECT,
  REPORT_DEVICE_SELECT,
} from '@/features/reports/server/persistence/report.prisma'
import { CUSTOM_FIELD_FORM_ORDER } from '@/server/persistence/custom-field.prisma'
import type { Prisma } from '@orm/client'

const REPORT_EDIT_SELECT = {
  id: true,
  authorId: true,
  status: true,
  processedAt: true,
  gameId: true,
  emulatorId: true,
} satisfies Prisma.ListingSelect & Prisma.PcListingSelect

export type ReportEditRecord = Prisma.ListingGetPayload<{ select: typeof REPORT_EDIT_SELECT }>

export const HANDHELD_EDIT_SELECT = {
  ...REPORT_EDIT_SELECT,
  deviceId: true,
} satisfies Prisma.ListingSelect

export const PC_EDIT_SELECT = {
  ...REPORT_EDIT_SELECT,
  cpuId: true,
  gpuId: true,
} satisfies Prisma.PcListingSelect

const EDIT_FORM_FIELD_SELECT = {
  id: true,
  name: true,
  label: true,
  type: true,
  options: true,
  defaultValue: true,
  placeholder: true,
  isRequired: true,
  rangeMin: true,
  rangeMax: true,
  rangeDecimals: true,
  rangeUnit: true,
  categoryId: true,
  categoryOrder: true,
  displayOrder: true,
  category: { select: { id: true, name: true, displayOrder: true } },
} satisfies Prisma.CustomFieldDefinitionSelect

const EDIT_FORM_FIELDS = {
  id: true,
  authorId: true,
  performanceId: true,
  notes: true,
  game: { select: { id: true, title: true, system: { select: { id: true, name: true } } } },
  emulator: {
    select: {
      id: true,
      name: true,
      customFieldDefinitions: { select: EDIT_FORM_FIELD_SELECT, orderBy: CUSTOM_FIELD_FORM_ORDER },
    },
  },
  customFieldValues: {
    select: {
      id: true,
      value: true,
      customFieldDefinition: { select: { id: true, type: true } },
    },
  },
} as const

export const HANDHELD_EDIT_FORM_SELECT = {
  ...EDIT_FORM_FIELDS,
  device: { select: REPORT_DEVICE_SELECT },
} satisfies Prisma.ListingSelect

export const PC_EDIT_FORM_SELECT = {
  ...EDIT_FORM_FIELDS,
  memorySize: true,
  os: true,
  osVersion: true,
  cpu: { select: PC_HARDWARE_SELECT },
  gpu: { select: PC_HARDWARE_SELECT },
} satisfies Prisma.PcListingSelect
