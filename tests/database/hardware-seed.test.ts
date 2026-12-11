import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { createPrismaClient } from '@/server/prisma-client'
import { type HardwareCatalog } from '../../prisma/seeders/hardware/schema'
import { seedCpus, seedDevices, seedGpus, seedSocs } from '../../prisma/seeders/hardware/seed'

const databaseUrl = new URL(process.env.DATABASE_URL ?? '')
if (
  !['localhost', '127.0.0.1'].includes(databaseUrl.hostname) ||
  databaseUrl.pathname !== '/emuready_test'
) {
  throw new Error('Database tests require the disposable localhost emuready_test database')
}

const db = createPrismaClient()
const BRAND = 'Hardware Seed Test Brand'
const SOC = 'Hardware Seed Test SoC'

const catalog: HardwareCatalog = {
  socs: [
    {
      name: SOC,
      manufacturer: BRAND,
      architecture: 'ARM64',
      processNode: '4nm',
      cpuCores: 8,
      gpuModel: 'Test GPU',
    },
  ],
  devices: [
    { brand: BRAND, model: 'Handheld', soc: SOC },
    { brand: BRAND, model: 'Phone', soc: null },
  ],
  cpus: [{ brand: BRAND, model: 'Test CPU' }],
  gpus: [{ brand: BRAND, model: 'Test GPU' }],
}

async function seedAll() {
  await seedSocs(db, catalog)
  await seedDevices(db, catalog)
  await seedCpus(db, catalog)
  await seedGpus(db, catalog)
}

async function readSeeded() {
  const brand = { brand: { name: BRAND } }
  return {
    devices: await db.device.findMany({
      where: brand,
      select: { modelName: true, soc: { select: { name: true } } },
      orderBy: { modelName: 'asc' },
    }),
    cpus: await db.cpu.findMany({ where: brand, select: { modelName: true } }),
    gpus: await db.gpu.findMany({ where: brand, select: { modelName: true } }),
    socs: await db.soC.count({ where: { name: SOC } }),
  }
}

beforeAll(() => {
  vi.spyOn(console, 'info').mockImplementation(() => undefined)
})

afterAll(async () => {
  const brand = { brand: { name: BRAND } }
  await db.device.deleteMany({ where: brand })
  await db.cpu.deleteMany({ where: brand })
  await db.gpu.deleteMany({ where: brand })
  await db.soC.deleteMany({ where: { name: SOC } })
  await db.deviceBrand.deleteMany({ where: { name: BRAND } })
  await db.$disconnect()
  vi.restoreAllMocks()
})

it('creates the catalog with its links, and a second run adds nothing', async () => {
  const expected = {
    devices: [
      { modelName: 'Handheld', soc: { name: SOC } },
      { modelName: 'Phone', soc: null },
    ],
    cpus: [{ modelName: 'Test CPU' }],
    gpus: [{ modelName: 'Test GPU' }],
    socs: 1,
  }

  await seedAll()
  expect(await readSeeded()).toEqual(expected)

  await seedAll()
  expect(await readSeeded()).toEqual(expected)
})
