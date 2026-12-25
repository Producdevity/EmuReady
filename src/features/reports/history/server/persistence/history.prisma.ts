import * as z from 'zod'
import {
  PC_HARDWARE_SELECT,
  REPORT_DEVICE_SELECT,
  REPORT_EMULATOR_SELECT,
  REPORT_GAME_SELECT,
  REPORT_PERFORMANCE_SELECT,
} from '@/features/reports/server/persistence/report.prisma'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { ApprovalStatus, type Prisma } from '@orm/client'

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

const REPORT_HISTORY_FIELDS = {
  id: true,
  createdAt: true,
  status: true,
  game: { select: REPORT_GAME_SELECT },
  emulator: { select: { name: true } },
  performance: { select: REPORT_PERFORMANCE_SELECT },
} as const

const LAST_REPORT_FIELDS = {
  createdAt: true,
  emulator: {
    select: { ...REPORT_EMULATOR_SELECT, systems: { select: { id: true, name: true } } },
  },
  customFieldValues: {
    select: { value: true, customFieldDefinition: { select: { id: true, type: true } } },
  },
} as const

export const LAST_HANDHELD_REPORT_SELECT = {
  ...LAST_REPORT_FIELDS,
  device: { select: REPORT_DEVICE_SELECT },
} satisfies Prisma.ListingSelect

export const LAST_PC_REPORT_SELECT = {
  ...LAST_REPORT_FIELDS,
  cpu: { select: PC_HARDWARE_SELECT },
  gpu: { select: PC_HARDWARE_SELECT },
  memorySize: true,
  os: true,
  osVersion: true,
} satisfies Prisma.PcListingSelect

const HARDWARE_NAME_SELECT = { modelName: true, brand: { select: { name: true } } } as const

export const HANDHELD_REPORT_HISTORY_SELECT = {
  ...REPORT_HISTORY_FIELDS,
  device: { select: HARDWARE_NAME_SELECT },
} satisfies Prisma.ListingSelect

export const PC_REPORT_HISTORY_SELECT = {
  ...REPORT_HISTORY_FIELDS,
  cpu: { select: HARDWARE_NAME_SELECT },
  gpu: { select: HARDWARE_NAME_SELECT },
  memorySize: true,
} satisfies Prisma.PcListingSelect

type HandheldReport = Prisma.ListingGetPayload<{ select: typeof HANDHELD_REPORT_HISTORY_SELECT }>
type PcReport = Prisma.PcListingGetPayload<{ select: typeof PC_REPORT_HISTORY_SELECT }>

export function mapHandheldReport(report: HandheldReport) {
  return { ...mapReport(report), hardwareLabel: brandedName(report.device) }
}

export function mapPcReport(report: PcReport) {
  return {
    ...mapReport(report),
    hardwareLabel: [
      brandedName(report.cpu),
      graphicsLabel(report.gpu),
      `${report.memorySize} GB`,
    ].join(', '),
  }
}

function mapReport(report: HandheldReport | PcReport) {
  return {
    id: report.id,
    createdAt: report.createdAt,
    status: report.status,
    game: report.game,
    emulatorName: report.emulator.name,
    performance: report.performance,
  }
}

export function countByStatus(groups: { status: ApprovalStatus; _count: number }[]) {
  const byStatus = {
    [ApprovalStatus.APPROVED]: 0,
    [ApprovalStatus.PENDING]: 0,
    [ApprovalStatus.REJECTED]: 0,
  }
  for (const group of groups) byStatus[group.status] = group._count
  return { total: Object.values(byStatus).reduce((sum, count) => sum + count, 0), byStatus }
}

const rejectionParamsSchema = z.object({
  report: z.object({ id: z.string() }),
  reason: z.string().nullable(),
})

export function rejectionReasonsByReport(notifications: { params: Prisma.JsonValue }[]) {
  return new Map(
    notifications.flatMap(({ params }) => {
      const parsed = rejectionParamsSchema.safeParse(params)
      return parsed.success ? [[parsed.data.report.id, parsed.data.reason] as const] : []
    }),
  )
}
