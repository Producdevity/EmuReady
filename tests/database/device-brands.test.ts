import { afterAll, describe, expect, it } from 'vitest'
import { GetDeviceBrandsSchema } from '@/schemas/deviceBrand'
import { DeviceBrandsRepository } from '@/server/repositories/device-brands.repository'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('device-brands')
const { db, prefix } = fixtures
const repository = new DeviceBrandsRepository(db)

afterAll(fixtures.cleanup)

async function createBrand(name: string) {
  return db.deviceBrand.create({ data: { name: `${prefix}-${name}` } })
}

async function addDevice(brandId: string) {
  return fixtures.createDevice({ brandId })
}

function brandNames(brands: { name: string }[]) {
  return brands.map((brand) => brand.name.replace(`${prefix}-`, ''))
}

describe('listing brands', () => {
  it('searches names case-insensitively and sorts by name ascending by default', async () => {
    const search = `${prefix}-list`
    await createBrand('list-Zeta')
    await createBrand('list-alpha')
    await createBrand('list-Mid')
    await createBrand('other')

    const brands = await repository.list(
      GetDeviceBrandsSchema.parse({ search: search.toUpperCase() }),
    )

    expect(brandNames(brands)).toEqual(['list-alpha', 'list-Mid', 'list-Zeta'])
  })

  it('sorts by name in the requested direction', async () => {
    await createBrand('dir-a')
    await createBrand('dir-b')

    const brands = await repository.list(
      GetDeviceBrandsSchema.parse({
        search: `${prefix}-dir`,
        sortField: 'name',
        sortDirection: 'desc',
      }),
    )

    expect(brandNames(brands)).toEqual(['dir-b', 'dir-a'])
  })

  it('sorts by device count and reports each count', async () => {
    const none = await createBrand('count-none')
    const one = await createBrand('count-one')
    const two = await createBrand('count-two')
    await addDevice(one.id)
    await addDevice(two.id)
    await addDevice(two.id)

    const descending = await repository.list(
      GetDeviceBrandsSchema.parse({
        search: `${prefix}-count`,
        sortField: 'devicesCount',
        sortDirection: 'desc',
      }),
    )
    const ascending = await repository.list(
      GetDeviceBrandsSchema.parse({
        search: `${prefix}-count`,
        sortField: 'devicesCount',
        sortDirection: 'asc',
      }),
    )

    expect(descending.map((brand) => [brand.id, brand._count.devices])).toEqual([
      [two.id, 2],
      [one.id, 1],
      [none.id, 0],
    ])
    expect(ascending.map((brand) => brand.id)).toEqual([none.id, one.id, two.id])
  })

  it('keeps only brands with CPUs when the category is cpu, and with GPUs when it is gpu', async () => {
    const cpuBrand = await createBrand('cat-cpu')
    const gpuBrand = await createBrand('cat-gpu')
    await createBrand('cat-neither')
    await db.cpu.create({ data: { brandId: cpuBrand.id, modelName: 'Core' } })
    await db.gpu.create({ data: { brandId: gpuBrand.id, modelName: 'Radeon' } })
    const search = `${prefix}-cat`

    const cpuBrands = await repository.list(
      GetDeviceBrandsSchema.parse({ search, category: 'cpu' }),
    )
    const gpuBrands = await repository.list(
      GetDeviceBrandsSchema.parse({ search, category: 'gpu' }),
    )

    expect(brandNames(cpuBrands)).toEqual(['cat-cpu'])
    expect(brandNames(gpuBrands)).toEqual(['cat-gpu'])
  })

  it('returns at most 50 brands by default and honours a smaller limit', async () => {
    await db.deviceBrand.createMany({
      data: Array.from({ length: 51 }, (_, index) => ({
        name: `${prefix}-bulk-${String(index).padStart(2, '0')}`,
      })),
    })
    const search = `${prefix}-bulk`

    const defaultPage = await repository.list(GetDeviceBrandsSchema.parse({ search }))
    const small = await repository.list(GetDeviceBrandsSchema.parse({ search, limit: 10 }))

    expect(defaultPage).toHaveLength(50)
    expect(small).toHaveLength(10)
    expect(small[0]?.name).toBe(`${prefix}-bulk-00`)
  })
})

describe('reading brands', () => {
  it('loads a brand by id with its device count, and null when it does not exist', async () => {
    const brand = await createBrand('byid')
    await addDevice(brand.id)

    expect((await repository.byIdWithCounts(brand.id))?._count.devices).toBe(1)
    expect((await repository.byId(brand.id))?.name).toBe(brand.name)
    expect(await repository.byId(crypto.randomUUID())).toBeNull()
    expect(await repository.byIdWithCounts(crypto.randomUUID())).toBeNull()
  })

  it('lists id and name for mobile sorted by name', async () => {
    const second = await createBrand('mobile-b')
    const first = await createBrand('mobile-a')

    const brands = await repository.listForMobile()

    const mine = brands.filter((brand) => brand.name.startsWith(`${prefix}-mobile`))
    expect(mine).toEqual([
      { id: first.id, name: first.name },
      { id: second.id, name: second.name },
    ])
  })

  it('lists brands with counts, most devices first', async () => {
    const small = await createBrand('with-counts-small')
    const large = await createBrand('with-counts-large')
    await addDevice(small.id)
    await addDevice(large.id)
    await addDevice(large.id)

    const brands = await repository.listWithCounts()

    const mine = brands.filter((brand) => brand.name.startsWith(`${prefix}-with-counts`))
    expect(mine.map((brand) => [brand.id, brand._count.devices])).toEqual([
      [large.id, 2],
      [small.id, 1],
    ])
  })

  it('counts brands with and without devices', async () => {
    const before = await repository.stats()
    const withDevice = await createBrand('stats-with')
    await createBrand('stats-without')
    await addDevice(withDevice.id)

    const after = await repository.stats()

    expect(after.withDevices - before.withDevices).toBe(1)
    expect(after.withoutDevices - before.withoutDevices).toBe(1)
    expect(after.total - before.total).toBe(2)
  })
})

describe('creating and renaming brands', () => {
  it('stores a new brand', async () => {
    const created = await repository.create({ name: `${prefix}-created` })

    expect(await db.deviceBrand.findUnique({ where: { id: created.id } })).toMatchObject({
      name: `${prefix}-created`,
    })
  })

  it('rejects a name that differs from an existing brand only by case', async () => {
    await createBrand('duplicate')

    await expect(repository.create({ name: `${prefix}-DUPLICATE` })).rejects.toMatchObject({
      code: 'CONFLICT',
    })
    expect(await repository.existsByName(`${prefix}-DUPLICATE`)).toBe(true)
  })

  it('renames a brand and lets it keep its own name', async () => {
    const brand = await createBrand('rename')

    await repository.update(brand.id, { name: brand.name })
    await repository.update(brand.id, { name: `${prefix}-renamed` })

    expect((await db.deviceBrand.findUnique({ where: { id: brand.id } }))?.name).toBe(
      `${prefix}-renamed`,
    )
  })

  it('rejects renaming a brand to another brand name and a missing brand', async () => {
    await createBrand('taken')
    const brand = await createBrand('wants-taken')

    await expect(repository.update(brand.id, { name: `${prefix}-TAKEN` })).rejects.toMatchObject({
      code: 'CONFLICT',
    })
    await expect(
      repository.update(crypto.randomUUID(), { name: `${prefix}-ghost` }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    expect(await repository.existsByName(`${prefix}-TAKEN`, brand.id)).toBe(true)
    expect(await repository.existsByName(`${prefix}-wants-taken`, brand.id)).toBe(false)
  })
})

describe('deleting brands', () => {
  it('deletes an unused brand', async () => {
    const brand = await createBrand('delete-unused')

    await repository.delete(brand.id)

    expect(await db.deviceBrand.findUnique({ where: { id: brand.id } })).toBeNull()
  })

  it('refuses to delete a brand that has devices and keeps it', async () => {
    const brand = await createBrand('delete-used')
    await addDevice(brand.id)

    await expect(repository.delete(brand.id)).rejects.toMatchObject({ code: 'BAD_REQUEST' })

    expect(await db.deviceBrand.findUnique({ where: { id: brand.id } })).not.toBeNull()
  })

  it('reports a missing brand', async () => {
    await expect(repository.delete(crypto.randomUUID())).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })
})
