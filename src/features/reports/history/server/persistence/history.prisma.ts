import {
  PC_HARDWARE_SELECT,
  REPORT_DEVICE_SELECT,
  REPORT_EMULATOR_SELECT,
  REPORT_GAME_SELECT,
  REPORT_PERFORMANCE_SELECT,
} from '@/features/reports/server/persistence/report.prisma'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import type { ApprovalStatus, Prisma } from '@orm/client'

/** Every report of an author, whatever its status. Only for showing authors their own reports. */
export function ownReportsWhere(authorId: string, status?: ApprovalStatus) {
  return {
    authorId,
    ...NOT_DELETED,
    ...(status ? { status } : {}),
  } satisfies Prisma.ListingWhereInput & Prisma.PcListingWhereInput
}

const OWN_REPORT_FIELDS = {
  id: true,
  status: true,
  createdAt: true,
  upvoteCount: true,
  downvoteCount: true,
  game: { select: REPORT_GAME_SELECT },
  emulator: { select: REPORT_EMULATOR_SELECT },
  performance: { select: REPORT_PERFORMANCE_SELECT },
} as const

export const OWN_HANDHELD_REPORT_SELECT = {
  ...OWN_REPORT_FIELDS,
  device: { select: REPORT_DEVICE_SELECT },
} satisfies Prisma.ListingSelect

export const OWN_PC_REPORT_SELECT = {
  ...OWN_REPORT_FIELDS,
  cpu: { select: PC_HARDWARE_SELECT },
  gpu: { select: PC_HARDWARE_SELECT },
  os: true,
  osVersion: true,
  memorySize: true,
} satisfies Prisma.PcListingSelect

const reportSelect = {
  id: true,
  createdAt: true,
  status: true,
  game: { select: { title: true, system: { select: { name: true } } } },
  emulator: { select: { name: true } },
} as const

export const HANDHELD_REPORT_HISTORY_SELECT = {
  ...reportSelect,
  device: { select: { modelName: true, brand: { select: { name: true } } } },
} satisfies Prisma.ListingSelect

export const PC_REPORT_HISTORY_SELECT = {
  ...reportSelect,
  cpu: { select: { modelName: true, brand: { select: { name: true } } } },
  gpu: { select: { modelName: true, brand: { select: { name: true } } } },
  memorySize: true,
} satisfies Prisma.PcListingSelect

export function mapHandheldReport(
  report: Prisma.ListingGetPayload<{ select: typeof HANDHELD_REPORT_HISTORY_SELECT }>,
) {
  return {
    id: report.id,
    createdAt: report.createdAt,
    status: report.status,
    title: report.game.title,
    systemName: report.game.system.name,
    emulatorName: report.emulator.name,
    hardwareLabel: `${report.device.brand.name} ${report.device.modelName}`,
  }
}

export function mapPcReport(
  report: Prisma.PcListingGetPayload<{ select: typeof PC_REPORT_HISTORY_SELECT }>,
) {
  return {
    id: report.id,
    createdAt: report.createdAt,
    status: report.status,
    title: report.game.title,
    systemName: report.game.system.name,
    emulatorName: report.emulator.name,
    hardwareLabel: [
      brandedName(report.cpu),
      graphicsLabel(report.gpu),
      `${report.memorySize} GB RAM`,
    ].join(' · '),
  }
}
