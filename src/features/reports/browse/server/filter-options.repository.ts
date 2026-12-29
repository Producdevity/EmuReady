import { type ListingType } from '@/schemas/common'
import { emulatorReportsWhere, publicEmulatorCounts } from '@/server/persistence/emulator.prisma'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import {
  DEVICE_OPTION_SELECT,
  EMULATOR_OPTION_SELECT,
  HARDWARE_OPTION_SELECT,
  SOC_OPTION_SELECT,
  SYSTEM_OPTION_SELECT,
} from './persistence/filter-options.prisma'

function byIds(ids: readonly string[] | undefined) {
  return ids && { id: { in: [...ids] } }
}

/** Every method lists the whole catalog unless it gets IDs. */
export class FilterOptionsRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  devices(ids?: readonly string[]) {
    return this.prisma.device.findMany({ where: byIds(ids), select: DEVICE_OPTION_SELECT })
  }

  socs(ids?: readonly string[]) {
    return this.prisma.soC.findMany({ where: byIds(ids), select: SOC_OPTION_SELECT })
  }

  cpus(ids?: readonly string[]) {
    return this.prisma.cpu.findMany({ where: byIds(ids), select: HARDWARE_OPTION_SELECT })
  }

  gpus(ids?: readonly string[]) {
    return this.prisma.gpu.findMany({ where: byIds(ids), select: HARDWARE_OPTION_SELECT })
  }

  systems(ids?: readonly string[]) {
    return this.prisma.system.findMany({ where: byIds(ids), select: SYSTEM_OPTION_SELECT })
  }

  emulators(ids?: readonly string[], type?: ListingType, showNsfw?: boolean) {
    return this.prisma.emulator.findMany({
      where: { ...byIds(ids), ...emulatorReportsWhere(type, publicEmulatorCounts(showNsfw)) },
      select: EMULATOR_OPTION_SELECT,
    })
  }
}
