import { type PrismaClient } from '@orm/client'
import { DeviceCatalogService } from './device-catalog.service'
import { DeviceResultsService } from './device-results.service'
import { EmulatorListService } from './emulator-list.service'
import { EmulatorResultsService } from './emulator-results.service'
import { HardwareResultsRepository } from './hardware-results.repository'

export function createHardwareResults(prisma: PrismaClient) {
  const repository = new HardwareResultsRepository(prisma)
  const deviceCatalog = new DeviceCatalogService(repository)
  const emulatorList = new EmulatorListService(repository)
  return {
    deviceCatalog,
    emulatorList,
    emulatorResults: new EmulatorResultsService(repository, emulatorList, deviceCatalog),
    deviceResults: new DeviceResultsService(repository, deviceCatalog),
  }
}
