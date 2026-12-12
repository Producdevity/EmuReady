import { type PrismaClient } from '@orm/client'
import { hardwareCatalog } from './catalog'
import { type HardwareCatalog } from './schema'

type Brand = { brand: string }

/** Rows that already exist are left as they are. */
async function brandIds(prisma: PrismaClient, rows: readonly Brand[]) {
  const names = [...new Set(rows.map((row) => row.brand))]
  await prisma.deviceBrand.createMany({
    data: names.map((name) => ({ name })),
    skipDuplicates: true,
  })
  const brands = await prisma.deviceBrand.findMany({
    where: { name: { in: names } },
    select: { id: true, name: true },
  })
  return new Map(brands.map((brand) => [brand.name, brand.id]))
}

function requireId(ids: Map<string, string>, name: string) {
  const id = ids.get(name)
  if (!id) throw new Error(`Missing ${name} after seeding it`)
  return id
}

export async function seedSocs(prisma: PrismaClient, catalog: HardwareCatalog = hardwareCatalog) {
  const { count } = await prisma.soC.createMany({ data: catalog.socs, skipDuplicates: true })
  console.info(`SoCs: ${count} added, ${catalog.socs.length - count} already present`)
}

export async function seedDevices(
  prisma: PrismaClient,
  catalog: HardwareCatalog = hardwareCatalog,
) {
  const brands = await brandIds(prisma, catalog.devices)
  const socs = await prisma.soC.findMany({ select: { id: true, name: true } })
  const socIds = new Map(socs.map((soc) => [soc.name, soc.id]))

  const { count } = await prisma.device.createMany({
    data: catalog.devices.map((device) => ({
      brandId: requireId(brands, device.brand),
      modelName: device.model,
      socId: device.soc === null ? null : requireId(socIds, device.soc),
    })),
    skipDuplicates: true,
  })
  console.info(`Devices: ${count} added, ${catalog.devices.length - count} already present`)
}

export async function seedCpus(prisma: PrismaClient, catalog: HardwareCatalog = hardwareCatalog) {
  const brands = await brandIds(prisma, catalog.cpus)
  const { count } = await prisma.cpu.createMany({
    data: catalog.cpus.map((cpu) => ({
      brandId: requireId(brands, cpu.brand),
      modelName: cpu.model,
    })),
    skipDuplicates: true,
  })
  console.info(`CPUs: ${count} added, ${catalog.cpus.length - count} already present`)
}

export async function seedGpus(prisma: PrismaClient, catalog: HardwareCatalog = hardwareCatalog) {
  const brands = await brandIds(prisma, catalog.gpus)
  const { count } = await prisma.gpu.createMany({
    data: catalog.gpus.map((gpu) => ({
      brandId: requireId(brands, gpu.brand),
      modelName: gpu.model,
    })),
    skipDuplicates: true,
  })
  console.info(`GPUs: ${count} added, ${catalog.gpus.length - count} already present`)
}
