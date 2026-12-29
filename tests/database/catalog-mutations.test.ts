import { afterAll, describe, expect, it } from 'vitest'
import { DevicesRepository } from '@/server/repositories/devices.repository'
import { EmulatorsRepository } from '@/server/repositories/emulators.repository'
import { ReleasesRepository } from '@/server/repositories/releases.repository'
import { SystemsRepository } from '@/server/repositories/systems.repository'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('catalog-mutations')
const { db, prefix } = fixtures

afterAll(fixtures.cleanup)

describe('devices', () => {
  const repository = new DevicesRepository(db)

  it('creates a device and returns only its id', async () => {
    const brand = await fixtures.createBrand()

    const created = await repository.create({ brandId: brand.id, modelName: `${prefix}-handheld` })

    expect(Object.keys(created)).toEqual(['id'])
    expect(await db.device.findUnique({ where: { id: created.id } })).toMatchObject({
      modelName: `${prefix}-handheld`,
      socId: null,
    })
  })

  it('renames a device', async () => {
    const device = await fixtures.createDevice()

    await repository.update(device.id, { modelName: `${prefix}-renamed` })

    expect((await db.device.findUnique({ where: { id: device.id } }))?.modelName).toBe(
      `${prefix}-renamed`,
    )
  })

  it('deletes an unused device and refuses one that has reports', async () => {
    const unused = await fixtures.createDevice()
    const used = await fixtures.createDevice()
    const catalog = await fixtures.createReportCatalog()
    const game = await fixtures.createGame()
    await fixtures.createListing(catalog, { gameId: game.id, deviceId: used.id })

    await repository.delete(unused.id)
    await expect(repository.delete(used.id)).rejects.toMatchObject({ kind: 'BAD_REQUEST' })

    expect(await db.device.findUnique({ where: { id: unused.id } })).toBeNull()
    expect(await db.device.findUnique({ where: { id: used.id } })).not.toBeNull()
  })
})

describe('systems', () => {
  const repository = new SystemsRepository(db)

  it('creates, renames and deletes a system', async () => {
    const created = await repository.create({ name: `${prefix}-system` })
    expect(Object.keys(created)).toEqual(['id'])

    await repository.update(created.id, { name: `${prefix}-system-renamed` })
    expect((await db.system.findUnique({ where: { id: created.id } }))?.name).toBe(
      `${prefix}-system-renamed`,
    )

    await repository.delete(created.id)
    expect(await db.system.findUnique({ where: { id: created.id } })).toBeNull()
  })

  it('refuses to delete a system that has games', async () => {
    const system = await fixtures.createSystem()
    await fixtures.createGame({ systemId: system.id })

    await expect(repository.delete(system.id)).rejects.toMatchObject({ kind: 'BAD_REQUEST' })

    expect(await db.system.findUnique({ where: { id: system.id } })).not.toBeNull()
  })
})

describe('system lookups', () => {
  it('returns only the ids that exist', async () => {
    const system = await fixtures.createSystem()

    expect(
      await new SystemsRepository(db).findExistingIds([system.id, crypto.randomUUID()]),
    ).toEqual([system.id])
  })
})

describe('emulators', () => {
  const repository = new EmulatorsRepository(db)

  it('creates an emulator and returns only its id', async () => {
    const created = await repository.create({ name: `${prefix}-emulator` })

    expect(Object.keys(created)).toEqual(['id'])
    expect(await db.emulator.findUnique({ where: { id: created.id } })).toMatchObject({
      name: `${prefix}-emulator`,
    })
  })

  it('replaces the supported systems', async () => {
    const [first, second, third] = await Promise.all([
      fixtures.createSystem(),
      fixtures.createSystem(),
      fixtures.createSystem(),
    ])
    const emulator = await repository.create({ name: `${prefix}-systems` })

    await repository.updateSupportedSystems(emulator.id, [first.id, second.id])
    await repository.updateSupportedSystems(emulator.id, [second.id, third.id])

    const stored = await db.emulator.findUnique({
      where: { id: emulator.id },
      select: { systems: { select: { id: true } } },
    })
    expect(stored?.systems.map((system) => system.id).sort()).toEqual([second.id, third.id].sort())
  })

  it('refuses to delete an emulator that has only PC reports', async () => {
    const catalog = await fixtures.createReportCatalog()
    const game = await fixtures.createGame()
    const cpu = await fixtures.createCpu()
    await fixtures.createPcListing(catalog, { gameId: game.id, cpuId: cpu.id })

    expect(await repository.reportCounts(catalog.emulator.id)).toEqual({
      listings: 0,
      pcListings: 1,
    })
    await expect(repository.delete(catalog.emulator.id)).rejects.toMatchObject({
      kind: 'BAD_REQUEST',
    })
    expect(await db.emulator.findUnique({ where: { id: catalog.emulator.id } })).not.toBeNull()
  })

  it('counts emulators with reports and with systems', async () => {
    const before = await repository.stats()
    const emulator = await repository.create({ name: `${prefix}-stats` })
    const system = await fixtures.createSystem()
    await repository.updateSupportedSystems(emulator.id, [system.id])

    const after = await repository.stats()

    expect(after.total - before.total).toBe(1)
    expect(after.withSystems - before.withSystems).toBe(1)
    expect(after.withListings).toBe(before.withListings)
  })
})

describe('releases', () => {
  it('records a download with the client details', async () => {
    const user = await fixtures.createUser()
    const release = await db.release.create({
      data: {
        channel: `${prefix}-stable`,
        versionCode: 1,
        versionName: '1.0.0',
        fileKey: `${prefix}.apk`,
        fileSha256: 'sha',
        sizeBytes: BigInt(1),
      },
    })

    try {
      await new ReleasesRepository(db).recordDownload({
        userId: user.id,
        releaseId: release.id,
        ip: '203.0.113.7',
        userAgent: null,
      })

      expect(await db.download.findMany({ where: { releaseId: release.id } })).toMatchObject([
        { userId: user.id, ip: '203.0.113.7', userAgent: null },
      ])
    } finally {
      await db.release.delete({ where: { id: release.id } })
    }
  })
})
