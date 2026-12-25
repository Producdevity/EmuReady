import {
  REPORT_DEVICE_SELECT,
  REPORT_EMULATOR_SELECT,
} from '@/features/reports/server/persistence/report.prisma'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import {
  type AnswerScope,
  BEST_HANDHELD_REPORT_SELECT,
  BEST_PC_REPORT_SELECT,
  BEST_REPORT_FIRST,
  handheldAnswerWhere,
  pcAnswerWhere,
} from './persistence/game-answer.prisma'

export interface AnswerTally {
  deviceId: string | null
  emulatorId: string
  performanceId: number
  count: number
  newestAt: Date | null
}

export class GameAnswerRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async handheldTallies(scope: AnswerScope): Promise<AnswerTally[]> {
    const groups = await this.prisma.listing.groupBy({
      by: ['deviceId', 'emulatorId', 'performanceId'],
      where: handheldAnswerWhere(scope),
      _count: { _all: true },
      _max: { createdAt: true },
    })
    return groups.map(({ _count, _max, ...group }) => ({
      ...group,
      count: _count._all,
      newestAt: _max.createdAt,
    }))
  }

  async pcTallies(scope: AnswerScope): Promise<AnswerTally[]> {
    const groups = await this.prisma.pcListing.groupBy({
      by: ['emulatorId', 'performanceId'],
      where: pcAnswerWhere(scope),
      _count: { _all: true },
      _max: { createdAt: true },
    })
    return groups.map(({ _count, _max, ...group }) => ({
      ...group,
      deviceId: null,
      count: _count._all,
      newestAt: _max.createdAt,
    }))
  }

  device(id: string) {
    return this.prisma.device.findUnique({ where: { id }, select: REPORT_DEVICE_SELECT })
  }

  async deviceIdsWithChip(chipId: string): Promise<string[]> {
    const devices = await this.prisma.device.findMany({
      where: { socId: chipId },
      select: { id: true },
    })
    return devices.map((device) => device.id)
  }

  emulator(id: string) {
    return this.prisma.emulator.findUniqueOrThrow({ where: { id }, select: REPORT_EMULATOR_SELECT })
  }

  async bestHandheldReport(scope: AnswerScope) {
    const report = await this.prisma.listing.findFirst({
      where: handheldAnswerWhere(scope),
      select: BEST_HANDHELD_REPORT_SELECT,
      orderBy: BEST_REPORT_FIRST,
    })
    return report && { ...report, hardware: brandedName(report.device) }
  }

  async bestPcReport(scope: AnswerScope) {
    const report = await this.prisma.pcListing.findFirst({
      where: pcAnswerWhere(scope),
      select: BEST_PC_REPORT_SELECT,
      orderBy: BEST_REPORT_FIRST,
    })
    return (
      report && {
        ...report,
        hardware: report.gpu ? graphicsLabel(report.gpu) : brandedName(report.cpu),
      }
    )
  }
}
