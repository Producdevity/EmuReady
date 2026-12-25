import { publicPcReportsWhere } from '@/features/reports/server/report-list-where'
import { RUNS_WELL_SHARE, WORST_GOOD_RANK } from '@/features/reports/shared/good-ratings'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { Prisma } from '@orm/client'
import {
  fromPublicReports,
  HARDWARE_DEVICE_SELECT,
  HARDWARE_EMULATOR_SELECT,
  type HardwareDevice,
  type HardwareEmulator,
} from './persistence/hardware-results.prisma'

export const BEST_GAMES_PER_SYSTEM = 3

interface RatingTally {
  rank: number
  count: number
}

export interface EmulatorTally extends RatingTally {
  systemId: string
  emulatorId: string
  onDevice: number
  onChip: number
}

export interface Hardware {
  deviceId?: string
  chipId?: string
}

export interface DeviceTally extends RatingTally {
  deviceId: string
}

export interface SystemEmulator {
  systemId: string
  emulatorId: string
}

export interface SystemGame {
  systemId: string
  id: string
  title: string
  imageUrl: string | null
  boxartUrl: string | null
  bannerUrl: string | null
}

export class HardwareResultsRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  emulators(): Promise<HardwareEmulator[]> {
    return this.prisma.emulator.findMany({ select: HARDWARE_EMULATOR_SELECT })
  }

  devices(): Promise<HardwareDevice[]> {
    return this.prisma.device.findMany({ select: HARDWARE_DEVICE_SELECT })
  }

  /** Reports per system, emulator and rating: from all devices, from the device and from its chip. */
  countBySystemAndEmulator(hardware: Hardware, showNsfw: boolean): Promise<EmulatorTally[]> {
    return this.prisma.$queryRaw(Prisma.sql`
      SELECT game."systemId", report."emulatorId", scale."rank",
        COUNT(*)::int AS "count",
        ${countWhere(Prisma.sql`report."deviceId"`, hardware.deviceId)} AS "onDevice",
        ${countWhere(Prisma.sql`device."socId"`, hardware.chipId)} AS "onChip"
      ${fromPublicReports(showNsfw)}
      GROUP BY game."systemId", report."emulatorId", scale."rank"
    `)
  }

  /** The most reported games with a cover that run well with the emulator given for their system. */
  async bestGames(
    emulators: SystemEmulator[],
    deviceId: string | undefined,
    showNsfw: boolean,
  ): Promise<SystemGame[]> {
    if (emulators.length === 0) return []
    const pairs = emulators.map(
      ({ systemId, emulatorId }) => Prisma.sql`(${systemId}, ${emulatorId})`,
    )
    return this.prisma.$queryRaw(Prisma.sql`
      SELECT "systemId", "id", "title", "imageUrl", "boxartUrl", "bannerUrl" FROM (
        SELECT game.*, ROW_NUMBER() OVER (
          PARTITION BY game."systemId" ORDER BY COUNT(*) DESC, game."id"
        ) AS "place"
        ${fromPublicReports(showNsfw)}
          AND (game."systemId", report."emulatorId") IN (${Prisma.join(pairs)})
          AND COALESCE(game."imageUrl", game."boxartUrl") IS NOT NULL
          ${deviceId ? Prisma.sql`AND report."deviceId" = ${deviceId}` : Prisma.empty}
        GROUP BY game."id"
        HAVING COUNT(*) FILTER (WHERE scale."rank" <= ${WORST_GOOD_RANK})
          >= ${RUNS_WELL_SHARE}::float * COUNT(*)
      ) ranked
      WHERE "place" <= ${BEST_GAMES_PER_SYSTEM}
      ORDER BY "systemId", "place"
    `)
  }

  countByDevice(showNsfw: boolean): Promise<DeviceTally[]> {
    return this.prisma.$queryRaw(Prisma.sql`
      SELECT report."deviceId", scale."rank", COUNT(*)::int AS "count"
      ${fromPublicReports(showNsfw)}
      GROUP BY report."deviceId", scale."rank"
    `)
  }

  countPcReports(emulatorId: string, showNsfw: boolean): Promise<number> {
    return this.prisma.pcListing.count({
      where: { AND: [publicPcReportsWhere({ showNsfw }), { emulatorId }] },
    })
  }

  countByDeviceOfEmulator(emulatorId: string, showNsfw: boolean): Promise<DeviceTally[]> {
    return this.prisma.$queryRaw(Prisma.sql`
      SELECT report."deviceId", scale."rank", COUNT(*)::int AS "count"
      ${fromPublicReports(showNsfw)} AND report."emulatorId" = ${emulatorId}
      GROUP BY report."deviceId", scale."rank"
    `)
  }
}

function countWhere(column: Prisma.Sql, id: string | undefined): Prisma.Sql {
  return id ? Prisma.sql`(COUNT(*) FILTER (WHERE ${column} = ${id}))::int` : Prisma.sql`0`
}
