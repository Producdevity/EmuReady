import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import {
  DEVICE_SOC_SELECT,
  type DeviceSocRecord,
  handheldVerdictWhere,
  pcVerdictWhere,
  PERFORMANCE_RANK_SELECT,
  toVerdictTally,
  VERDICT_TALLY_AGGREGATES,
  type HandheldVerdictHardware,
  type PerformanceRankRecord,
  type VerdictTally,
} from './persistence/report-verdict.prisma'

export class ReportVerdictRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  deviceSoc(deviceId: string): Promise<DeviceSocRecord | null> {
    return this.prisma.device.findUnique({ where: { id: deviceId }, select: DEVICE_SOC_SELECT })
  }

  performanceRanks(): Promise<PerformanceRankRecord[]> {
    return this.prisma.performanceScale.findMany({ select: PERFORMANCE_RANK_SELECT })
  }

  /** On hardware, a report on the device itself counts for `device`, any other for `soc`. */
  async handheldTallies(
    gameIds: readonly string[],
    hardware: HandheldVerdictHardware,
    showAdultGames: boolean,
  ): Promise<VerdictTally[]> {
    const where = handheldVerdictWhere(gameIds, hardware, showAdultGames)
    if (!hardware.deviceId && !hardware.socId) {
      const groups = await this.prisma.listing.groupBy({
        by: ['gameId', 'performanceId'],
        where,
        ...VERDICT_TALLY_AGGREGATES,
      })
      return groups.map((group) => toVerdictTally(group, 'all'))
    }
    const groups = await this.prisma.listing.groupBy({
      by: ['gameId', 'deviceId', 'performanceId'],
      where,
      ...VERDICT_TALLY_AGGREGATES,
    })
    return groups.map((group) =>
      toVerdictTally(group, group.deviceId === hardware.deviceId ? 'device' : 'soc'),
    )
  }

  async pcTallies(
    gameIds: readonly string[],
    cpuId: string | undefined,
    showAdultGames: boolean,
  ): Promise<VerdictTally[]> {
    const groups = await this.prisma.pcListing.groupBy({
      by: ['gameId', 'performanceId'],
      where: pcVerdictWhere(gameIds, cpuId, showAdultGames),
      ...VERDICT_TALLY_AGGREGATES,
    })
    return groups.map((group) => toVerdictTally(group, cpuId ? 'cpu' : 'all'))
  }
}
