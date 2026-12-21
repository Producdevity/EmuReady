import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import {
  BRANDED_HARDWARE_SELECT,
  DEVICE_FACET_SELECT,
  EMULATOR_FACET_SELECT,
  PERFORMANCE_FACET_SELECT,
} from './persistence/game-report-facets.prisma'

export class GameReportFacetsRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  devicesByIds(ids: string[]) {
    return this.prisma.device.findMany({ where: { id: { in: ids } }, select: DEVICE_FACET_SELECT })
  }

  cpusByIds(ids: string[]) {
    return this.prisma.cpu.findMany({ where: { id: { in: ids } }, select: BRANDED_HARDWARE_SELECT })
  }

  gpusByIds(ids: string[]) {
    return this.prisma.gpu.findMany({ where: { id: { in: ids } }, select: BRANDED_HARDWARE_SELECT })
  }

  emulatorsByIds(ids: string[]) {
    return this.prisma.emulator.findMany({
      where: { id: { in: ids } },
      select: EMULATOR_FACET_SELECT,
    })
  }

  performanceScalesByIds(ids: number[]) {
    return this.prisma.performanceScale.findMany({
      where: { id: { in: ids } },
      select: PERFORMANCE_FACET_SELECT,
    })
  }
}
