/**
 * Writes the hardware catalog (SoCs, devices, CPUs, GPUs) of the database in DATABASE_URL
 * to the JSON files the seeders read. The export runs in a read-only transaction.
 *
 * Usage: DATABASE_URL=<production URL> pnpm exec tsx prisma/seeders/hardware/export.ts
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { format, resolveConfig } from 'prettier'
import { createPrismaClient } from '@/server/prisma-client'
import { Prisma } from '@orm'
import { HardwareCatalogSchema, type HardwareCatalog } from './schema'

const byText = (a: string, b: string) => a.localeCompare(b, 'en')

async function readCatalog(): Promise<HardwareCatalog> {
  const prisma = createPrismaClient()
  try {
    // Repeatable read gives all four queries one snapshot, so devices never name a SoC the
    // export does not contain.
    return await prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SET TRANSACTION READ ONLY`
        const [socs, devices, cpus, gpus] = await Promise.all([
          tx.soC.findMany({
            select: {
              name: true,
              manufacturer: true,
              architecture: true,
              processNode: true,
              cpuCores: true,
              gpuModel: true,
            },
          }),
          tx.device.findMany({
            select: {
              modelName: true,
              brand: { select: { name: true } },
              soc: { select: { name: true } },
            },
          }),
          tx.cpu.findMany({ select: { modelName: true, brand: { select: { name: true } } } }),
          tx.gpu.findMany({ select: { modelName: true, brand: { select: { name: true } } } }),
        ])
        const toPart = (part: (typeof cpus)[number]) => ({
          brand: part.brand.name,
          model: part.modelName,
        })
        const byPart = (a: { brand: string; model: string }, b: { brand: string; model: string }) =>
          byText(a.brand, b.brand) || byText(a.model, b.model)

        return HardwareCatalogSchema.parse({
          socs: socs.sort((a, b) => byText(a.name, b.name)),
          devices: devices
            .map((device) => ({
              brand: device.brand.name,
              model: device.modelName,
              soc: device.soc?.name ?? null,
            }))
            .sort(byPart),
          cpus: cpus.map(toPart).sort(byPart),
          gpus: gpus.map(toPart).sort(byPart),
        })
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    )
  } finally {
    await prisma.$disconnect()
  }
}

async function writeRows(file: string, rows: readonly unknown[]) {
  const path = join(import.meta.dirname, file)
  const options = await resolveConfig(path)
  writeFileSync(path, await format(JSON.stringify(rows), { ...options, filepath: path }))
}

async function main() {
  const { host, pathname } = new URL(process.env.DATABASE_URL ?? '')
  console.info(`Exporting the hardware catalog from ${host}${pathname}`)
  const catalog = await readCatalog()
  await writeRows('socs.json', catalog.socs)
  await writeRows('devices.json', catalog.devices)
  await writeRows('cpus.json', catalog.cpus)
  await writeRows('gpus.json', catalog.gpus)
  console.info(
    `${catalog.socs.length} SoCs, ${catalog.devices.length} devices, ${catalog.cpus.length} CPUs, ${catalog.gpus.length} GPUs`,
  )
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
