import { EMULATOR_VERSION_FIELD_NAME } from '@/constants/customFields'
import { DELETION_FIELDS } from '@/features/reports/server/persistence/report-deletion.prisma'
import {
  PC_HARDWARE_SELECT,
  REPORT_CUSTOM_FIELD_VALUE_SELECT,
  REPORT_DEVICE_SELECT,
  REPORT_EMULATOR_SELECT,
  REPORT_GAME_SELECT,
  REPORT_PERFORMANCE_SELECT,
} from '@/features/reports/server/persistence/report.prisma'
import { activeBanWhere } from '@/server/persistence/user-bans.prisma'
import { USER_PUBLIC_IDENTITY_SELECT } from '@/server/persistence/user.prisma'
import { type Prisma } from '@orm/client'

const PC_HARDWARE_FIELDS = {
  cpuId: true,
  gpuId: true,
  memorySize: true,
  os: true,
  osVersion: true,
  cpu: { select: PC_HARDWARE_SELECT },
  gpu: { select: PC_HARDWARE_SELECT },
} as const

const HANDHELD_HARDWARE_FIELDS = {
  deviceId: true,
  device: { select: REPORT_DEVICE_SELECT },
} as const

const REVIEW_LIST_FIELDS = {
  id: true,
  gameId: true,
  emulatorId: true,
  performanceId: true,
  authorId: true,
  status: true,
  createdAt: true,
  game: { select: REPORT_GAME_SELECT },
  emulator: { select: REPORT_EMULATOR_SELECT },
  performance: { select: REPORT_PERFORMANCE_SELECT },
  author: { select: USER_PUBLIC_IDENTITY_SELECT },
} as const

/** Active bans are read for the risk profiles; responses only carry the public author. */
function pendingFields() {
  return {
    ...REVIEW_LIST_FIELDS,
    notes: true,
    author: {
      select: {
        ...USER_PUBLIC_IDENTITY_SELECT,
        userBans: { where: activeBanWhere(), select: { reason: true } },
      },
    },
    customFieldValues: { select: REPORT_CUSTOM_FIELD_VALUE_SELECT },
  } as const
}

export function handheldPendingSelect() {
  return { ...pendingFields(), ...HANDHELD_HARDWARE_FIELDS } satisfies Prisma.ListingSelect
}

export function pcPendingSelect() {
  return { ...pendingFields(), ...PC_HARDWARE_FIELDS } satisfies Prisma.PcListingSelect
}

export function riskCandidateSelect() {
  return {
    id: true,
    authorId: true,
    author: { select: { userBans: { where: activeBanWhere(), select: { reason: true } } } },
    customFieldValues: {
      where: { customFieldDefinition: { name: EMULATOR_VERSION_FIELD_NAME } },
      select: { value: true, customFieldDefinition: { select: { name: true, label: true } } },
    },
  } satisfies Prisma.ListingSelect & Prisma.PcListingSelect
}

const PROCESSED_FIELDS = {
  ...REVIEW_LIST_FIELDS,
  processedAt: true,
  processedNotes: true,
  processedByUser: { select: { id: true, name: true } },
} as const

export const HANDHELD_PROCESSED_SELECT = {
  ...PROCESSED_FIELDS,
  ...HANDHELD_HARDWARE_FIELDS,
} satisfies Prisma.ListingSelect

export const PC_PROCESSED_SELECT = {
  ...PROCESSED_FIELDS,
  ...PC_HARDWARE_FIELDS,
} satisfies Prisma.PcListingSelect

export const HANDHELD_ADMIN_LIST_SELECT = {
  ...REVIEW_LIST_FIELDS,
  ...DELETION_FIELDS,
  ...HANDHELD_HARDWARE_FIELDS,
} satisfies Prisma.ListingSelect

export const PC_ADMIN_LIST_SELECT = {
  ...REVIEW_LIST_FIELDS,
  ...DELETION_FIELDS,
  ...PC_HARDWARE_FIELDS,
} satisfies Prisma.PcListingSelect

const ADMIN_EDIT_FIELDS = {
  id: true,
  gameId: true,
  emulatorId: true,
  performanceId: true,
  authorId: true,
  notes: true,
  status: true,
  createdAt: true,
  author: { select: USER_PUBLIC_IDENTITY_SELECT },
  game: {
    select: {
      id: true,
      title: true,
      status: true,
      imageUrl: true,
      boxartUrl: true,
      system: { select: { id: true, name: true } },
    },
  },
  emulator: { select: { id: true, name: true } },
  customFieldValues: {
    select: {
      id: true,
      value: true,
      customFieldDefinition: { select: { id: true, name: true, label: true, type: true } },
    },
  },
} as const

export const HANDHELD_ADMIN_EDIT_SELECT = {
  ...ADMIN_EDIT_FIELDS,
  deviceId: true,
  device: {
    select: {
      id: true,
      modelName: true,
      brand: { select: { id: true, name: true } },
      soc: { select: { id: true, name: true, manufacturer: true } },
    },
  },
} satisfies Prisma.ListingSelect

export const PC_ADMIN_EDIT_SELECT = {
  ...ADMIN_EDIT_FIELDS,
  ...PC_HARDWARE_FIELDS,
} satisfies Prisma.PcListingSelect

export const MODERATOR_INFO_SELECT = {
  status: true,
  processedAt: true,
  processedNotes: true,
  processedByUser: { select: { id: true, name: true } },
} satisfies Prisma.ListingSelect & Prisma.PcListingSelect

export const MODERATOR_INFO_VOTE_SELECT = {
  id: true,
  value: true,
  createdAt: true,
  nullifiedAt: true,
  user: { select: { id: true, name: true, trustScore: true } },
} satisfies Prisma.VoteSelect & Prisma.PcListingVoteSelect
